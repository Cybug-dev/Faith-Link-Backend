import { Hono } from "hono";
import { eq, and, ne, asc, desc, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { lessons, lessonCompletions, lessonRevisions, lessonReadingProgress, lessonDocuments } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { requireTenantRole, requireChurchPermission, type TenantContext } from "../middleware/tenant.js";
import { hasPermission } from "../services/church-permissions.js";
import {
  createLessonSchema,
  updateLessonSchema,
  lessonIdParamSchema,
} from "../validation/lesson.js";
import { syncUserAchievements } from "../services/progress.js";
import { createChurchLesson, updateChurchLesson } from "../services/lesson-authoring.js";
import { boundedFormData, deleteOriginal, DocumentError, extractDocument, signedDownload, uploadOriginal } from "../services/lesson-documents.js";
import { z } from "zod";

export const lessonRouter = new Hono<TenantContext>();

const ALL_MEMBER_ROLES = ["admin", "pastor", "leader", "member"];

/**
 * GET /api/churches/:id/lessons
 * Lists lessons for a church tenant.
 * - Regular members only see 'published' lessons.
 * - Church leaders see all lessons (including drafts).
 * - Enriches each lesson with completion status for the requesting user.
 */
lessonRouter.get("/:id/lessons", requireAuth, requireTenantRole(ALL_MEMBER_ROLES), async (c) => {
  const churchId = c.get("churchId");
  const memberRole = c.get("memberRole");
  const userId = c.get("userId");

  try {
    // 1. Fetch lessons
    const canManage = hasPermission(memberRole, "lessons.manage");
    const lessonList = await db
      .select()
      .from(lessons)
      .where(
        canManage
          ? eq(lessons.churchId, churchId)
          : and(eq(lessons.churchId, churchId), eq(lessons.status, "published"))
      )
      .orderBy(asc(lessons.orderIndex), asc(lessons.createdAt));

    // 2. Fetch completions for this user in this church
    const userCompletions = await db
      .select({
        lessonId: lessonCompletions.lessonId,
        revisionId: lessonCompletions.revisionId,
        completedAt: lessonCompletions.completedAt,
      })
      .from(lessonCompletions)
      .where(and(eq(lessonCompletions.churchId, churchId), eq(lessonCompletions.userId, userId)));

    const revisions = lessonList.length ? await db.select().from(lessonRevisions)
      .where(and(inArray(lessonRevisions.lessonId, lessonList.map((item) => item.id)),
        eq(lessonRevisions.status, "published"))).orderBy(desc(lessonRevisions.number)) : [];
    const latestByLesson = new Map<string, (typeof revisions)[number]>();
    for (const revision of revisions) if (!latestByLesson.has(revision.lessonId)) latestByLesson.set(revision.lessonId, revision);
    const completionMap = new Map<string, Date>();
    for (const comp of userCompletions) {
      if (comp.revisionId === latestByLesson.get(comp.lessonId)?.id) completionMap.set(comp.lessonId, comp.completedAt);
    }

    const mappedLessons = lessonList.filter((lesson) => canManage || latestByLesson.has(lesson.id)).map((lesson) => {
      const completedAt = completionMap.get(lesson.id);
      const published = latestByLesson.get(lesson.id);
      return {
        ...lesson,
        ...(!canManage && published ? { title: published.title, summary: published.summary,
          category: published.category, series: published.series, topic: published.topic,
          coverImageUrl: published.coverImageUrl,
          content: published.sections.map((section) => section.body).join("\n\n") } : {}),
        isCompleted: Boolean(completedAt),
        completedAt: completedAt ? completedAt.toISOString() : null,
      };
    });

    return c.json({
      churchId,
      total: mappedLessons.length,
      lessons: mappedLessons,
    });
  } catch (err) {
    console.error("Error retrieving lessons:", err);
    return c.json({ error: "Internal Server Error: Failed to retrieve lessons" }, 500);
  }
});

/**
 * GET /api/churches/:id/lessons/:lessonId
 * Retrieves a single lesson's details with completion status.
 */
lessonRouter.get("/:id/lessons/:lessonId", requireAuth, requireTenantRole(ALL_MEMBER_ROLES), async (c) => {
  const churchId = c.get("churchId");
  const lessonId = c.req.param("lessonId");
  const memberRole = c.get("memberRole");
  const userId = c.get("userId");

  const paramValidation = lessonIdParamSchema.safeParse({ id: churchId, lessonId });
  if (!paramValidation.success) {
    return c.json(
      { error: `Bad Request: ${paramValidation.error.issues[0]?.message}` },
      400
    );
  }

  try {
    const [lesson] = await db
      .select()
      .from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId)))
      .limit(1);

    if (!lesson) {
      return c.json({ error: "Not Found: Lesson not found in this church" }, 404);
    }

    const canManage = hasPermission(memberRole, "lessons.manage");
    if (!canManage && lesson.status !== "published") {
      return c.json({ error: "Not Found: Lesson not found in this church" }, 404);
    }

    const [latestRevision] = await db.select().from(lessonRevisions)
      .where(and(eq(lessonRevisions.lessonId, lessonId), eq(lessonRevisions.status, "published")))
      .orderBy(desc(lessonRevisions.number)).limit(1);
    if (!canManage && !latestRevision) return c.json({ error: "Not Found: Lesson not found in this church" }, 404);
    const [draftRevision] = canManage ? await db.select().from(lessonRevisions)
      .where(and(eq(lessonRevisions.lessonId, lessonId), eq(lessonRevisions.status, "draft")))
      .limit(1) : [];
    const [completion] = await db
      .select()
      .from(lessonCompletions)
      .where(
        and(
          eq(lessonCompletions.lessonId, lessonId),
          latestRevision ? eq(lessonCompletions.revisionId, latestRevision.id) : undefined,
          eq(lessonCompletions.userId, userId)
        )
      )
      .limit(1);

    return c.json({
      lesson: !canManage && latestRevision ? { ...lesson, title: latestRevision.title,
        summary: latestRevision.summary, category: latestRevision.category,
        series: latestRevision.series, topic: latestRevision.topic, coverImageUrl: latestRevision.coverImageUrl,
        content: latestRevision.sections.map((section) => section.body).join("\n\n") } : lesson,
      draftRevision: canManage ? draftRevision ?? null : undefined,
      publishedRevision: canManage ? latestRevision ?? null : undefined,
      isCompleted: Boolean(completion),
      completedAt: completion?.completedAt ? completion.completedAt.toISOString() : null,
    });
  } catch (err) {
    console.error("Error retrieving lesson:", err);
    return c.json({ error: "Internal Server Error: Failed to retrieve lesson" }, 500);
  }
});

/**
 * POST /api/churches/:id/lessons
 * Creates a new lesson within a church.
 * Guarded by requireChurchPermission('lessons.manage') (admin, pastor).
 */
lessonRouter.post("/:id/lessons", requireAuth, requireChurchPermission("lessons.manage"), async (c) => {
  const churchId = c.get("churchId");
  const userId = c.get("userId");
  const rawBody = await c.req.json().catch(() => null);

  if (!rawBody || typeof rawBody !== "object") {
    return c.json({ error: "Bad Request: Invalid JSON request body" }, 400);
  }

  const validation = createLessonSchema.safeParse(rawBody);
  if (!validation.success) {
    return c.json(
      {
        error: "Validation Error: Invalid lesson payload",
        details: validation.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      },
      400
    );
  }

  const { slug } = validation.data;

  try {
    // Check if slug is unique in this church
    const [existing] = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(and(eq(lessons.churchId, churchId), eq(lessons.slug, slug)))
      .limit(1);

    if (existing) {
      return c.json(
        { error: `Conflict: A lesson with slug '${slug}' already exists in this church` },
        409
      );
    }

    const newLesson = await createChurchLesson(churchId, userId, validation.data);

    return c.json(
      {
        message: "Lesson created successfully",
        lesson: newLesson,
      },
      201
    );
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("BAD_REQUEST: ")) {
      return c.json({ error: `Bad Request: ${err.message.slice(13)}` }, 400);
    }
    console.error("Error creating lesson:", err);
    return c.json({ error: "Internal Server Error: Failed to create lesson" }, 500);
  }
});

/**
 * PUT /api/churches/:id/lessons/:lessonId
 * Updates an existing lesson.
 * Guarded by requireChurchPermission('lessons.manage') (admin, pastor).
 */
lessonRouter.put("/:id/lessons/:lessonId", requireAuth, requireChurchPermission("lessons.manage"), async (c) => {
  const churchId = c.get("churchId");
  const userId = c.get("userId");
  const lessonId = c.req.param("lessonId");
  const rawBody = await c.req.json().catch(() => null);

  const paramValidation = lessonIdParamSchema.safeParse({ id: churchId, lessonId });
  if (!paramValidation.success) {
    return c.json(
      { error: `Bad Request: ${paramValidation.error.issues[0]?.message}` },
      400
    );
  }

  if (!rawBody || typeof rawBody !== "object") {
    return c.json({ error: "Bad Request: Invalid JSON request body" }, 400);
  }

  const validation = updateLessonSchema.safeParse(rawBody);
  if (!validation.success) {
    return c.json(
      {
        error: "Validation Error: Invalid update payload",
        details: validation.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      },
      400
    );
  }

  const updateData = validation.data;

  try {
    const [existing] = await db
      .select()
      .from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId)))
      .limit(1);

    if (!existing) {
      return c.json({ error: "Not Found: Lesson not found in this church" }, 404);
    }

    if (updateData.slug && updateData.slug !== existing.slug) {
      const [slugConflict] = await db
        .select({ id: lessons.id })
        .from(lessons)
        .where(
          and(
            eq(lessons.churchId, churchId),
            eq(lessons.slug, updateData.slug),
            ne(lessons.id, lessonId)
          )
        )
        .limit(1);

      if (slugConflict) {
        return c.json(
          { error: `Conflict: Another lesson with slug '${updateData.slug}' already exists in this church` },
          409
        );
      }
    }

    const updatedLesson = await updateChurchLesson(churchId, lessonId, userId, updateData);

    return c.json({
      message: "Lesson updated successfully",
      lesson: updatedLesson,
    });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("BAD_REQUEST: ")) {
      return c.json({ error: `Bad Request: ${err.message.slice(13)}` }, 400);
    }
    console.error("Error updating lesson:", err);
    return c.json({ error: "Internal Server Error: Failed to update lesson" }, 500);
  }
});

/** Import an original into a draft only after extracting safe, editable plain text. */
lessonRouter.post("/:id/lessons/:lessonId/documents", requireAuth, requireChurchPermission("lessons.manage"), async (c) => {
  const churchId = c.get("churchId");
  const lessonId = c.req.param("lessonId");
  const userId = c.get("userId");
  if (!lessonIdParamSchema.safeParse({ id: churchId, lessonId }).success) return c.json({ error: "Invalid lesson ID" }, 400);
  let key: string | undefined;
  try {
    const form = await boundedFormData(c.req.raw);
    const file = form.get("file");
    if (!(file instanceof File)) throw new DocumentError("Choose a PDF or DOCX file");
    const extracted = await extractDocument(file);
    const [owned] = await db.select({ id: lessons.id }).from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId))).limit(1);
    if (!owned) return c.json({ error: "Lesson not found in this church" }, 404);
    key = await uploadOriginal(churchId, lessonId, extracted.bytes, extracted.mediaType);
    const outcome = await db.transaction(async (tx) => {
      const [lesson] = await tx.select().from(lessons)
        .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId))).limit(1).for("update");
      if (!lesson) throw new DocumentError("Lesson not found in this church");
      const [draft] = await tx.select().from(lessonRevisions)
        .where(and(eq(lessonRevisions.lessonId, lessonId), eq(lessonRevisions.status, "draft"))).limit(1);
      let revisionId: string;
      if (draft) {
        await tx.update(lessonRevisions).set({ sections: extracted.sections, authorId: userId })
          .where(eq(lessonRevisions.id, draft.id));
        revisionId = draft.id;
      } else {
        const [latest] = await tx.select({ number: lessonRevisions.number }).from(lessonRevisions)
          .where(eq(lessonRevisions.lessonId, lessonId)).orderBy(desc(lessonRevisions.number)).limit(1);
        const [created] = await tx.insert(lessonRevisions).values({ lessonId, number: (latest?.number ?? 0) + 1,
          status: "draft", title: lesson.title, summary: lesson.summary, category: lesson.category,
          series: lesson.series, topic: lesson.topic, coverImageUrl: lesson.coverImageUrl,
          sections: extracted.sections, authorId: userId }).returning({ id: lessonRevisions.id });
        revisionId = created.id;
      }
      await tx.update(lessons).set({ content: extracted.sections.map((section) => section.body).join("\n\n"),
        updatedAt: new Date() }).where(eq(lessons.id, lessonId));
      const [document] = await tx.insert(lessonDocuments).values({ churchId, lessonId, revisionId,
        uploadedBy: userId, objectKey: key!, originalName: extracted.name,
        mediaType: extracted.mediaType, byteSize: extracted.bytes.length }).returning();
      return { revisionId, document };
    });
    return c.json({ revisionId: outcome.revisionId, document: { id: outcome.document.id,
      originalName: outcome.document.originalName, byteSize: outcome.document.byteSize },
      sections: extracted.sections }, 201);
  } catch (error) {
    if (key) await deleteOriginal(key).catch((cleanupError) => console.error("Orphan document cleanup failed", cleanupError));
    if (error instanceof DocumentError) return c.json({ error: error.message }, 400);
    console.error("Lesson document import failed", error);
    return c.json({ error: "Document import failed. The draft was not changed." }, 500);
  }
});

lessonRouter.get("/:id/lessons/:lessonId/documents", requireAuth, requireTenantRole(ALL_MEMBER_ROLES), async (c) => {
  const churchId = c.get("churchId");
  const lessonId = c.req.param("lessonId");
  if (!lessonIdParamSchema.safeParse({ id: churchId, lessonId }).success) return c.json({ error: "Invalid lesson ID" }, 400);
  const canManage = hasPermission(c.get("memberRole"), "lessons.manage");
  const [lesson] = await db.select({ status: lessons.status }).from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId))).limit(1);
  if (!lesson || (!canManage && lesson.status !== "published")) return c.json({ error: "Lesson unavailable" }, 404);
  const documents = await db.select({ id: lessonDocuments.id, originalName: lessonDocuments.originalName,
    byteSize: lessonDocuments.byteSize, revisionId: lessonDocuments.revisionId,
    revisionStatus: lessonRevisions.status }).from(lessonDocuments)
    .innerJoin(lessonRevisions, eq(lessonDocuments.revisionId, lessonRevisions.id))
    .where(and(eq(lessonDocuments.churchId, churchId), eq(lessonDocuments.lessonId, lessonId),
      canManage ? undefined : eq(lessonRevisions.status, "published")));
  return c.json({ documents });
});

lessonRouter.get("/:id/lessons/:lessonId/documents/:documentId/download", requireAuth,
  requireTenantRole(ALL_MEMBER_ROLES), async (c) => {
    const churchId = c.get("churchId");
    const lessonId = c.req.param("lessonId");
    const documentId = c.req.param("documentId");
    if (!lessonIdParamSchema.safeParse({ id: churchId, lessonId }).success || !z.string().uuid().safeParse(documentId).success) {
      return c.json({ error: "Invalid document ID" }, 400);
    }
    const canManage = hasPermission(c.get("memberRole"), "lessons.manage");
    const [row] = await db.select({ key: lessonDocuments.objectKey, lessonStatus: lessons.status,
      revisionStatus: lessonRevisions.status }).from(lessonDocuments)
      .innerJoin(lessons, eq(lessonDocuments.lessonId, lessons.id))
      .innerJoin(lessonRevisions, eq(lessonDocuments.revisionId, lessonRevisions.id))
      .where(and(eq(lessonDocuments.id, documentId), eq(lessonDocuments.churchId, churchId),
        eq(lessonDocuments.lessonId, lessonId), eq(lessons.churchId, churchId))).limit(1);
    if (!row || (!canManage && (row.lessonStatus !== "published" || row.revisionStatus !== "published"))) {
      return c.json({ error: "Document unavailable" }, 404);
    }
    try { return c.json({ url: await signedDownload(row.key), expiresInSeconds: 300 }); }
    catch (error) { console.error("Document signing failed", error); return c.json({ error: "Document temporarily unavailable" }, 503); }
  });

/**
 * POST /api/churches/:id/lessons/:lessonId/complete
 * Records lesson completion for the authenticated member.
 * Idempotent: duplicate submissions return success without error.
 */
lessonRouter.post("/:id/lessons/:lessonId/complete", requireAuth, requireTenantRole(ALL_MEMBER_ROLES), async (c) => {
  const churchId = c.get("churchId");
  const lessonId = c.req.param("lessonId");
  const userId = c.get("userId");
  const memberRole = c.get("memberRole");

  const paramValidation = lessonIdParamSchema.safeParse({ id: churchId, lessonId });
  if (!paramValidation.success) {
    return c.json(
      { error: `Bad Request: ${paramValidation.error.issues[0]?.message}` },
      400
    );
  }

  try {
    const [lesson] = await db
      .select({ id: lessons.id, status: lessons.status })
      .from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId)))
      .limit(1);

    if (!lesson) {
      return c.json({ error: "Not Found: Lesson not found in this church" }, 404);
    }

    const canManage = hasPermission(memberRole, "lessons.manage");
    if (!canManage && lesson.status !== "published") {
      return c.json({ error: "Not Found: Lesson not found in this church" }, 404);
    }

    const [revision] = await db.select({ id: lessonRevisions.id }).from(lessonRevisions)
      .where(and(eq(lessonRevisions.lessonId, lessonId), eq(lessonRevisions.status, "published")))
      .orderBy(desc(lessonRevisions.number)).limit(1);
    if (!revision) return c.json({ error: "Not Found: Published lesson revision unavailable" }, 404);

    const [inserted] = await db
      .insert(lessonCompletions)
      .values({
        lessonId,
        revisionId: revision.id,
        userId,
        churchId,
        completedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (!inserted) {
      const [existing] = await db
        .select()
        .from(lessonCompletions)
        .where(
          and(
            eq(lessonCompletions.revisionId, revision.id),
            eq(lessonCompletions.userId, userId)
          )
        )
        .limit(1);

      return c.json({
        message: "Lesson was already completed",
        lessonId,
        isCompleted: true,
        completedAt: existing?.completedAt ? existing.completedAt.toISOString() : null,
      });
    }

    if (inserted) {
      await db.insert(lessonReadingProgress).values({ lessonId, revisionId: revision.id, userId,
        completedAt: inserted.completedAt }).onConflictDoUpdate({
          target: [lessonReadingProgress.revisionId, lessonReadingProgress.userId],
          set: { completedAt: inserted.completedAt, updatedAt: new Date() },
        });
      syncUserAchievements(userId).catch((err) =>
        console.error("Error evaluating achievements on lesson completion:", err)
      );
    }

    return c.json(
      {
        message: "Lesson marked as completed successfully",
        lessonId,
        isCompleted: true,
        completedAt: inserted.completedAt.toISOString(),
      },
      201
    );
  } catch (err) {
    console.error("Error recording lesson completion:", err);
    return c.json({ error: "Internal Server Error: Failed to record lesson completion" }, 500);
  }
});
