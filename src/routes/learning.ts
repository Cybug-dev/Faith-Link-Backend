import { Hono } from "hono";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import { churchMembers, churches, lessonCompletions, lessonReadingProgress, lessonRevisions, lessons, profiles, quizzes } from "../db/schema.js";
import { requireAuth, type AuthContext } from "../middleware/auth.js";
import { syncUserAchievements } from "../services/progress.js";

export const learningRouter = new Hono<AuthContext>();
const uuid = z.string().uuid();
const positionSchema = z.object({ revisionId: uuid, sectionId: uuid });

async function memberChurchIds(userId: string) {
  const rows = await db.select({ churchId: churchMembers.churchId }).from(churchMembers)
    .where(and(eq(churchMembers.userId, userId), eq(churchMembers.status, "active")));
  return rows.map((row) => row.churchId);
}

function visibleLesson(churchIds: string[]) {
  return churchIds.length ? or(isNull(lessons.churchId), inArray(lessons.churchId, churchIds))! : isNull(lessons.churchId);
}

/** Resolve publication and membership for every learner operation, including writes. */
async function accessibleRevision(userId: string, lessonId: string, revisionId?: string) {
  const churchIds = await memberChurchIds(userId);
  const [lesson] = await db.select().from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.status, "published"), visibleLesson(churchIds))).limit(1);
  if (!lesson) return null;
  const [revision] = await db.select().from(lessonRevisions)
    .where(and(eq(lessonRevisions.lessonId, lesson.id), eq(lessonRevisions.status, "published"),
      revisionId ? eq(lessonRevisions.id, revisionId) : undefined))
    .orderBy(desc(lessonRevisions.number)).limit(1);
  return revision ? { lesson, revision, churchIds } : null;
}

learningRouter.get("/lessons", requireAuth, async (c) => {
  const parsed = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20), offset: z.coerce.number().int().min(0).default(0) })
    .safeParse(c.req.query());
  if (!parsed.success) return c.json({ error: "Bad Request: Invalid pagination" }, 400);
  const userId = c.get("userId");
  const rows = await db.select().from(lessons)
    .where(and(eq(lessons.status, "published"), isNull(lessons.churchId)))
    .orderBy(lessons.orderIndex, lessons.createdAt)
    .limit(parsed.data.limit).offset(parsed.data.offset);
  const items = await Promise.all(rows.map(async (lesson) => {
    const [revision] = await db.select({ id: lessonRevisions.id, number: lessonRevisions.number,
      title: lessonRevisions.title, summary: lessonRevisions.summary, category: lessonRevisions.category,
      series: lessonRevisions.series, topic: lessonRevisions.topic, coverImageUrl: lessonRevisions.coverImageUrl })
      .from(lessonRevisions).where(and(eq(lessonRevisions.lessonId, lesson.id), eq(lessonRevisions.status, "published")))
      .orderBy(desc(lessonRevisions.number)).limit(1);
    if (!revision) return null;
    const [progress] = await db.select().from(lessonReadingProgress)
      .where(and(eq(lessonReadingProgress.revisionId, revision.id), eq(lessonReadingProgress.userId, userId))).limit(1);
    return { id: lesson.id, title: revision.title, summary: revision.summary, category: revision.category,
      series: revision.series, topic: revision.topic, coverImageUrl: revision.coverImageUrl,
      scope: lesson.churchId ? "church" : "global", churchId: lesson.churchId, revisionId: revision.id,
      revisionNumber: revision.number, completedAt: progress?.completedAt ?? null };
  }));
  return c.json({ lessons: items.filter((item) => item !== null), limit: parsed.data.limit, offset: parsed.data.offset });
});

learningRouter.get("/lessons/:lessonId", requireAuth, async (c) => {
  const lessonId = c.req.param("lessonId");
  if (!uuid.safeParse(lessonId).success) return c.json({ error: "Bad Request: Invalid lesson ID" }, 400);
  const userId = c.get("userId");
  const found = await accessibleRevision(userId, lessonId);
  if (!found) return c.json({ error: "Not Found: Lesson is unavailable" }, 404);
  const [progress] = await db.select().from(lessonReadingProgress)
    .where(and(eq(lessonReadingProgress.revisionId, found.revision.id), eq(lessonReadingProgress.userId, userId))).limit(1);
  const [church] = found.lesson.churchId ? await db.select({ name: churches.name }).from(churches)
    .where(eq(churches.id, found.lesson.churchId)).limit(1) : [];
  const publisherId = found.revision.publishedBy ?? found.revision.authorId ?? found.lesson.createdBy;
  const [publisher] = await db.select({ displayName: profiles.displayName }).from(profiles)
    .where(eq(profiles.userId, publisherId)).limit(1);
  const quizList = found.churchIds.length ? await db.select({ id: quizzes.id, churchId: quizzes.churchId }).from(quizzes)
    .where(and(eq(quizzes.lessonId, lessonId), eq(quizzes.status, "published"), isNull(quizzes.deletedAt), inArray(quizzes.churchId, found.churchIds)))
    .limit(1) : [];
  return c.json({ lesson: { id: found.lesson.id, title: found.revision.title, summary: found.revision.summary,
    category: found.revision.category, series: found.revision.series, topic: found.revision.topic,
    coverImageUrl: found.revision.coverImageUrl, scope: found.lesson.churchId ? "church" : "global",
    churchId: found.lesson.churchId, churchName: church?.name ?? null,
    publisherName: publisher?.displayName ?? null }, revision: found.revision, progress: progress ?? null, quiz: quizList[0] ?? null });
});

learningRouter.put("/lessons/:lessonId/progress", requireAuth, async (c) => {
  const lessonId = c.req.param("lessonId");
  const parsed = positionSchema.safeParse(await c.req.json().catch(() => null));
  if (!uuid.safeParse(lessonId).success || !parsed.success) return c.json({ error: "Bad Request: Invalid reading position" }, 400);
  const userId = c.get("userId");
  const found = await accessibleRevision(userId, lessonId, parsed.data.revisionId);
  if (!found) return c.json({ error: "Not Found: Lesson revision is unavailable" }, 404);
  if (!found.revision.sections.some((section) => section.id === parsed.data.sectionId)) {
    return c.json({ error: "Bad Request: Section does not belong to this revision" }, 400);
  }
  const [progress] = await db.insert(lessonReadingProgress).values({ lessonId, revisionId: found.revision.id, userId,
    sectionId: parsed.data.sectionId }).onConflictDoUpdate({ target: [lessonReadingProgress.revisionId, lessonReadingProgress.userId],
    set: { sectionId: parsed.data.sectionId, updatedAt: new Date() } }).returning();
  return c.json({ progress });
});

learningRouter.post("/lessons/:lessonId/complete", requireAuth, async (c) => {
  const lessonId = c.req.param("lessonId");
  const parsed = z.object({ revisionId: uuid }).safeParse(await c.req.json().catch(() => null));
  if (!uuid.safeParse(lessonId).success || !parsed.success) return c.json({ error: "Bad Request: Invalid lesson revision" }, 400);
  const userId = c.get("userId");
  const found = await accessibleRevision(userId, lessonId, parsed.data.revisionId);
  if (!found) return c.json({ error: "Not Found: Lesson revision is unavailable" }, 404);
  const outcome = await db.transaction(async (tx) => {
    const [completion] = await tx.insert(lessonCompletions).values({ lessonId, revisionId: found.revision.id,
      userId, churchId: found.lesson.churchId }).onConflictDoNothing().returning();
    const timestamp = completion?.completedAt ?? (await tx.select({ completedAt: lessonCompletions.completedAt }).from(lessonCompletions)
      .where(and(eq(lessonCompletions.revisionId, found.revision.id), eq(lessonCompletions.userId, userId))).limit(1))[0]?.completedAt;
    if (!timestamp) throw new Error("Completion could not be resolved");
    await tx.insert(lessonReadingProgress).values({ lessonId, revisionId: found.revision.id, userId, completedAt: timestamp })
      .onConflictDoUpdate({ target: [lessonReadingProgress.revisionId, lessonReadingProgress.userId],
        set: { completedAt: timestamp, updatedAt: new Date() } });
    return { completedAt: timestamp, fresh: Boolean(completion) };
  });
  if (outcome.fresh) syncUserAchievements(userId).catch((error) => console.error("Achievement evaluation failed:", error));
  return c.json({ lessonId, revisionId: found.revision.id, completedAt: outcome.completedAt });
});

learningRouter.get("/lessons/:lessonId/history", requireAuth, async (c) => {
  const lessonId = c.req.param("lessonId");
  if (!uuid.safeParse(lessonId).success) return c.json({ error: "Bad Request: Invalid lesson ID" }, 400);
  const found = await accessibleRevision(c.get("userId"), lessonId);
  if (!found) return c.json({ error: "Not Found: Lesson is unavailable" }, 404);
  const history = await db.select({ revisionId: lessonCompletions.revisionId, completedAt: lessonCompletions.completedAt })
    .from(lessonCompletions).where(and(eq(lessonCompletions.lessonId, lessonId), eq(lessonCompletions.userId, c.get("userId"))))
    .orderBy(desc(lessonCompletions.completedAt));
  return c.json({ history });
});
