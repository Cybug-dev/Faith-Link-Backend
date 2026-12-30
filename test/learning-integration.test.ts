import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { and, eq } from "drizzle-orm";
import { verifyTestDatabase } from "../scripts/test-env.mjs";
import { db } from "../src/db/index.js";
import { lessonCompletions, lessonRevisions, lessons } from "../src/db/schema.js";
import { churchFixtures } from "./helpers/church-fixtures.js";
import { startTestAuth } from "./helpers/test-auth.js";

test("learner journey keeps churches and lesson revisions separate", async () => {
  if (process.env.FAITHLINK_TEST_ENV_LOADED !== "true") throw new Error("Use npm run test:learning");
  await verifyTestDatabase();
  const auth = await startTestAuth();
  const app = (await import("../src/index.js")).default;
  const fixtures = churchFixtures();
  const request = async (method: string, path: string, userId: string, body?: unknown) => {
    const response = await app.request(path, { method, headers: { authorization: `Bearer ${await auth.token(userId)}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as any };
  };
  try {
    const [adminA, memberA, memberA2, memberB] = await Promise.all([fixtures.user("learn-admin-a"), fixtures.user("learn-member-a"), fixtures.user("learn-member-a2"), fixtures.user("learn-member-b")]);
    const churchA = await fixtures.church("Learn A", adminA);
    const churchB = await fixtures.church("Learn B", memberB);
    await fixtures.member(churchA.id, memberA);
    await fixtures.member(churchA.id, memberA2);
    const lessonPath = `/api/churches/${churchA.id}/lessons`;
    const created = await request("POST", lessonPath, adminA, { title: "First lesson", slug: `test-${fixtures.runId}`,
      content: "First body", category: "Life Lessons", status: "draft", sections: [
        { title: "First", body: "Read Psalm 1", scriptureReferences: ["Psalm 1:1 (KJV)"], orderIndex: 0 },
        { title: "Second", body: "Continue", scriptureReferences: [], orderIndex: 1 },
      ] });
    assert.equal(created.status, 201);
    const lessonId = created.body.lesson.id as string;
    assert.equal((await request("GET", `/api/lessons/${lessonId}`, memberA)).status, 404);
    assert.equal((await request("PUT", `${lessonPath}/${lessonId}`, adminA, { status: "published" })).status, 200);
    const detail = await request("GET", `/api/lessons/${lessonId}`, memberA);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.revision.sections.length, 2);
    const revisionId = detail.body.revision.id as string;
    const firstSection = detail.body.revision.sections[0].id as string;
    const secondSection = detail.body.revision.sections[1].id as string;
    assert.equal((await request("GET", `/api/lessons/${lessonId}`, memberB)).status, 404);
    assert.equal((await request("PUT", `/api/lessons/${lessonId}/progress`, memberB,
      { revisionId, sectionId: firstSection })).status, 404);
    assert.equal((await request("PUT", `/api/lessons/${lessonId}/progress`, memberA,
      { revisionId, sectionId: secondSection })).status, 200);
    assert.equal((await request("GET", `/api/lessons/${lessonId}`, memberA)).body.progress.sectionId, secondSection);
    assert.equal((await request("GET", `/api/lessons/${lessonId}`, memberA2)).body.progress, null);
    const completion = await Promise.all(Array.from({ length: 3 }, () => request("POST", `/api/lessons/${lessonId}/complete`, memberA, { revisionId })));
    assert.ok(completion.every((item) => item.status === 200));
    const oldRows = await db.select().from(lessonCompletions)
      .where(and(eq(lessonCompletions.revisionId, revisionId), eq(lessonCompletions.userId, memberA)));
    assert.equal(oldRows.length, 1);
    const edit = await request("PUT", `${lessonPath}/${lessonId}`, adminA,
      { title: "Secret draft title", content: "Revised body", category: "Hidden category" });
    assert.equal(edit.status, 200);
    const stillPublished = await request("GET", `/api/lessons/${lessonId}`, memberA);
    assert.equal(stillPublished.body.revision.id, revisionId);
    assert.equal(stillPublished.body.lesson.title, "First lesson");
    assert.equal(stillPublished.body.lesson.category, "Life Lessons");
    const legacyRead = await request("GET", `${lessonPath}/${lessonId}`, memberA);
    assert.equal(legacyRead.body.lesson.title, "First lesson");
    assert.equal(legacyRead.body.lesson.content, "Read Psalm 1\n\nContinue");
    assert.equal((await request("GET", "/api/lessons", memberA)).body.lessons.find((item: any) => item.id === lessonId), undefined);
    assert.equal((await request("GET", lessonPath, memberA)).body.lessons.find((item: any) => item.id === lessonId).title, "First lesson");
    const publish = await request("PUT", `${lessonPath}/${lessonId}`, adminA, { status: "published" });
    assert.equal(publish.status, 200);
    const revised = await request("GET", `/api/lessons/${lessonId}`, memberA);
    assert.notEqual(revised.body.revision.id, revisionId);
    assert.equal(revised.body.progress, null);
    assert.equal((await request("GET", `/api/lessons/${lessonId}/history`, memberA)).body.history[0].revisionId, revisionId);
    const [oldRevision] = await db.select().from(lessonRevisions).where(eq(lessonRevisions.id, revisionId));
    assert.equal(oldRevision.sections[0].body, "Read Psalm 1");

    const [globalLesson] = await db.insert(lessons).values({ churchId: null, title: "Global lesson", slug: `test-${randomUUID()}`,
      content: "Global body", status: "published", createdBy: adminA }).returning();
    await db.insert(lessonRevisions).values({ lessonId: globalLesson.id, number: 1, status: "published", title: globalLesson.title,
      sections: [{ id: randomUUID(), title: "Global", body: "Global body", scriptureReferences: [], orderIndex: 0 }], publishedAt: new Date() });
    assert.equal((await request("GET", `/api/lessons/${globalLesson.id}`, memberB)).status, 200);
    assert.ok((await request("GET", "/api/lessons", memberA)).body.lessons.some((item: any) => item.id === globalLesson.id));
    assert.equal((await request("POST", "/api/lessons", adminA, {})).status, 404);
    assert.notEqual(churchA.id, churchB.id);
  } finally {
    await verifyTestDatabase();
    await fixtures.cleanup();
    await auth.close();
  }
});
