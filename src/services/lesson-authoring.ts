import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { lessonRevisions, lessons } from "../db/schema.js";
import type { CreateLessonInput, UpdateLessonInput } from "../validation/lesson.js";

type Sections = typeof lessonRevisions.$inferInsert.sections;

/** Give each section a stable ID and reject ambiguous ordering. */
function sectionsFor(title: string, content: string, supplied?: CreateLessonInput["sections"]): Sections {
  const sections = supplied?.map((section) => ({ ...section, id: section.id ?? randomUUID() })) ??
    (content.trim() ? [{ id: randomUUID(), title, body: content, scriptureReferences: [], orderIndex: 0 }] : []);
  if (new Set(sections.map((section) => section.id)).size !== sections.length ||
      new Set(sections.map((section) => section.orderIndex)).size !== sections.length) {
    throw new Error("BAD_REQUEST: Lesson section IDs and ordering must be unique");
  }
  return sections.sort((a, b) => a.orderIndex - b.orderIndex);
}

/** Atomically create a church lesson and its first draft revision. */
export function createChurchLesson(churchId: string, userId: string, input: CreateLessonInput) {
  return db.transaction(async (tx) => {
    const [lesson] = await tx.insert(lessons).values({ churchId, createdBy: userId, title: input.title,
      slug: input.slug, summary: input.summary ?? null, content: input.content, status: "draft",
      category: input.category ?? null, series: input.series ?? null, topic: input.topic ?? null,
      coverImageUrl: input.coverImageUrl ?? null, orderIndex: input.orderIndex }).returning();
    await tx.insert(lessonRevisions).values({ lessonId: lesson.id, number: 1,
      status: "draft", title: lesson.title, authorId: userId,
      summary: lesson.summary, category: lesson.category, series: lesson.series, topic: lesson.topic,
      coverImageUrl: lesson.coverImageUrl, sections: sectionsFor(lesson.title, lesson.content, input.sections),
      publishedAt: null });
    return lesson;
  });
}

/** Keep published rows immutable while an editor changes the draft or publishes it. */
export function updateChurchLesson(churchId: string, lessonId: string, userId: string, input: UpdateLessonInput) {
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId))).limit(1).for("update");
    if (!current) throw new Error("NOT_FOUND: Lesson not found in this church");
    const changedContent = input.title !== undefined || input.summary !== undefined ||
      input.content !== undefined || input.sections !== undefined || input.category !== undefined ||
      input.series !== undefined || input.topic !== undefined || input.coverImageUrl !== undefined;
    if (current.status === "published" && input.status === "published" && changedContent) {
      throw new Error("BAD_REQUEST: Save a draft before publishing revised content");
    }
    const [updated] = await tx.update(lessons).set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.status !== undefined ? { status: input.status === "draft" && current.status === "published" ? "published" : input.status } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.series !== undefined ? { series: input.series } : {}),
      ...(input.topic !== undefined ? { topic: input.topic } : {}),
      ...(input.coverImageUrl !== undefined ? { coverImageUrl: input.coverImageUrl } : {}),
      ...(input.orderIndex !== undefined ? { orderIndex: input.orderIndex } : {}), updatedAt: new Date(),
    }).where(and(eq(lessons.id, lessonId), eq(lessons.churchId, churchId))).returning();
    const [latest] = await tx.select().from(lessonRevisions).where(eq(lessonRevisions.lessonId, lessonId))
      .orderBy(desc(lessonRevisions.number)).limit(1);
    const [draft] = await tx.select().from(lessonRevisions)
      .where(and(eq(lessonRevisions.lessonId, lessonId), eq(lessonRevisions.status, "draft"))).limit(1);
    if (changedContent || input.status === "published") {
      const nextSections = input.sections ? sectionsFor(updated.title, updated.content, input.sections) :
        input.content !== undefined ? sectionsFor(updated.title, updated.content) :
        draft?.sections ?? latest?.sections ?? sectionsFor(updated.title, updated.content);
      if (input.status === "published" && (!nextSections.length || nextSections.every((section) => !section.body.trim()))) {
        throw new Error("BAD_REQUEST: Add lesson content before publishing");
      }
      if (draft) {
        await tx.update(lessonRevisions).set({ title: updated.title, summary: updated.summary, sections: nextSections,
          category: updated.category, series: updated.series, topic: updated.topic, coverImageUrl: updated.coverImageUrl,
          authorId: userId, publishedBy: input.status === "published" ? userId : null,
          status: input.status === "published" ? "published" : "draft",
          publishedAt: input.status === "published" ? new Date() : null })
          .where(and(eq(lessonRevisions.id, draft.id), eq(lessonRevisions.status, "draft")));
      } else if (changedContent || !latest) {
        await tx.insert(lessonRevisions).values({ lessonId, number: (latest?.number ?? 0) + 1,
          authorId: userId, publishedBy: input.status === "published" ? userId : null,
          title: updated.title, summary: updated.summary, sections: nextSections,
          category: updated.category, series: updated.series, topic: updated.topic, coverImageUrl: updated.coverImageUrl,
          status: input.status === "published" ? "published" : "draft",
          publishedAt: input.status === "published" ? new Date() : null });
      }
    }
    return updated;
  });
}
