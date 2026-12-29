import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { verifyTestDatabase } from "../scripts/test-env.mjs";
import { startTestAuth } from "./helpers/test-auth.js";
import { churchFixtures } from "./helpers/church-fixtures.js";
import { db } from "../src/db/index.js";
import { lessons, quizAnswers, quizAttempts, quizAttemptSnapshots, quizOptions, quizQuestions, quizzes } from "../src/db/schema.js";

const quizBody = (title: string, lessonId?: string) => ({
  title,
  status: "published",
  passingScore: 60,
  ...(lessonId ? { lessonId } : {}),
  questions: [
    { text: `${title} original first question`, pointValue: 2, orderIndex: 0, options: [
      { text: "First correct", isCorrect: true, orderIndex: 0 },
      { text: "First wrong", isCorrect: false, orderIndex: 1 },
    ] },
    { text: `${title} original second question`, pointValue: 1, orderIndex: 1, options: [
      { text: "Second correct", isCorrect: true, orderIndex: 0 },
      { text: "Second wrong", isCorrect: false, orderIndex: 1 },
    ] },
  ],
});

test("authenticated quiz routes preserve tenant ownership and frozen attempt results", async (suite) => {
  if (process.env.FAITHLINK_TEST_ENV_LOADED !== "true") throw new Error("Run through npm run test:quiz-security");
  await verifyTestDatabase();
  const app = (await import("../src/index.js")).default as unknown as Hono;
  const auth = await startTestAuth();
  const fixtures = churchFixtures();
  const request = async (method: string, path: string, userId: string, body?: unknown) => app.request(path, {
    method,
    headers: { authorization: `Bearer ${await auth.token(userId)}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const create = async (churchId: string, userId: string, body: unknown) => {
    const response = await request("POST", `/api/churches/${churchId}/quizzes`, userId, body);
    return { response, body: await response.json() };
  };

  try {
    const [adminA, adminB, memberA, memberA2, concurrentUser] = await Promise.all(
      ["quiz-admin-a", "quiz-admin-b", "quiz-member-a", "quiz-member-a2", "quiz-concurrent"].map(fixtures.user)
    );
    const churchA = await fixtures.church("Quiz Church A", adminA);
    const churchB = await fixtures.church("Quiz Church B", adminB);
    await fixtures.member(churchB.id, adminA);
    for (const userId of [memberA, memberA2, concurrentUser]) await fixtures.member(churchA.id, userId);
    const [lessonA] = await db.insert(lessons).values({ churchId: churchA.id, title: "A lesson", slug: `test-${fixtures.runId}-lesson-a`, content: "A", status: "published", createdBy: adminA }).returning();
    const [lessonB] = await db.insert(lessons).values({ churchId: churchB.id, title: "B lesson", slug: `test-${fixtures.runId}-lesson-b`, content: "B", status: "published", createdBy: adminB }).returning();
    const pathA = `/api/churches/${churchA.id}`;
    const pathB = `/api/churches/${churchB.id}`;
    const createdA = await create(churchA.id, adminA, quizBody("Quiz A", lessonA.id));
    assert.equal(createdA.response.status, 201);
    let quizA = createdA.body.quiz;
    const createdB = await create(churchB.id, adminB, quizBody("Quiz B", lessonB.id));
    assert.equal(createdB.response.status, 201);
    const quizB = createdB.body.quiz;
    const createdA2 = await create(churchA.id, adminA, quizBody("Quiz A2"));
    assert.equal(createdA2.response.status, 201);
    const quizA2 = createdA2.body.quiz;

    await suite.test("question and option IDs cannot cross quiz or church boundaries", async () => {
      const ownQuestion = quizA.questions[0];
      const otherQuestion = quizB.questions[0];
      const otherOption = otherQuestion.options[0];
      const ownUpdate = await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        questions: [
          { id: ownQuestion.id, text: "Authorized own question update", options: ownQuestion.options.map((option: { id: string }) => ({ id: option.id })) },
          { id: quizA.questions[1].id },
        ],
      });
      assert.equal(ownUpdate.status, 200);
      quizA = (await ownUpdate.json()).quiz;

      const crossQuestion = await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        title: "Must roll back", questions: [{ id: otherQuestion.id, text: "Stolen question" }],
      });
      assert.equal(crossQuestion.status, 400);
      assert.equal((await db.select().from(quizQuestions).where(eq(quizQuestions.id, otherQuestion.id)))[0]?.text, otherQuestion.text);
      assert.equal((await db.select().from(quizzes).where(eq(quizzes.id, quizA.id)))[0]?.title, "Quiz A");
      assert.equal((await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        questions: [{ id: quizA2.questions[0].id, text: "Wrong quiz in same church" }],
      })).status, 400);

      const crossOption = await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        title: "Must also roll back", questions: [
          { id: quizA.questions[0].id, options: [{ id: otherOption.id, isCorrect: true }, { text: "Replacement", isCorrect: false }] },
          { id: quizA.questions[1].id },
        ],
      });
      assert.equal(crossOption.status, 400);
      assert.equal((await db.select().from(quizOptions).where(eq(quizOptions.id, otherOption.id)))[0]?.text, otherOption.text);
      assert.equal((await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        questions: [
          { id: quizA.questions[0].id, options: [{ id: quizA.questions[1].options[0].id }, { text: "Replacement", isCorrect: true }] },
          { id: quizA.questions[1].id },
        ],
      })).status, 400);
      assert.equal((await db.select().from(quizzes).where(eq(quizzes.id, quizA.id)))[0]?.title, "Quiz A");
      assert.equal((await request("PUT", `${pathB}/quizzes/${quizB.id}`, adminA, { title: "Forbidden" })).status, 403);
      assert.equal((await request("PUT", `${pathA}/quizzes/${quizA.id}`, memberA, { title: "Forbidden" })).status, 403);
    });

    await suite.test("quiz lesson links require an available lesson in the same church", async () => {
      assert.equal((await create(churchA.id, adminA, quizBody("Cross lesson", lessonB.id))).response.status, 400);
      assert.equal((await create(churchA.id, adminA, quizBody("Missing lesson", randomUUID()))).response.status, 400);
      assert.equal((await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, { lessonId: lessonB.id })).status, 400);
      assert.equal((await db.select().from(quizzes).where(eq(quizzes.id, quizA.id)))[0]?.lessonId, lessonA.id);
    });

    await suite.test("exactly one correct option and private answer keys", async () => {
      const zero = quizBody("Zero correct");
      zero.questions[0].options[0].isCorrect = false;
      assert.equal((await create(churchA.id, adminA, zero)).response.status, 400);
      const multiple = quizBody("Multiple correct");
      multiple.questions[0].options[1].isCorrect = true;
      assert.equal((await create(churchA.id, adminA, multiple)).response.status, 400);
      const invalidUpdate = await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        questions: [
          { id: quizA.questions[0].id, options: [{ text: "One", isCorrect: false }, { text: "Two", isCorrect: false }] },
          { id: quizA.questions[1].id },
        ],
      });
      assert.equal(invalidUpdate.status, 400);
      const detail = await (await request("GET", `${pathA}/quizzes/${quizA.id}`, memberA)).json();
      assert.equal("isCorrect" in detail.quiz.questions[0].options[0], false);
      const managerStart = await (await request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, adminA)).json();
      assert.equal("isCorrect" in managerStart.questions[0].options[0], false);
    });

    await suite.test("editing a quiz cannot alter an already-started attempt", async () => {
      const start = await request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, memberA);
      assert.equal(start.status, 201);
      const started = await start.json();
      const oldAttempt = started.attempt;
      const oldQuestion = started.questions[0];
      const oldCorrectOption = oldQuestion.options[0];
      assert.equal("isCorrect" in oldCorrectOption, false);
      assert.equal(oldAttempt.maxScore, 3);

      const edit = await request("PUT", `${pathA}/quizzes/${quizA.id}`, adminA, {
        passingScore: 100,
        questions: [
          { id: quizA.questions[0].id, text: "Edited after start", pointValue: 5, options: [
            { text: "New correct", isCorrect: true }, { text: "New wrong", isCorrect: false },
          ] },
          { id: quizA.questions[1].id },
        ],
      });
      assert.equal(edit.status, 200);
      quizA = (await edit.json()).quiz;

      const resumed = await (await request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, memberA)).json();
      assert.equal(resumed.attempt.id, oldAttempt.id);
      assert.equal(resumed.questions[0].text, oldQuestion.text);
      assert.deepEqual(resumed.questions[0].options.map((option: { text: string }) => option.text), oldQuestion.options.map((option: { text: string }) => option.text));
      assert.equal((await request("POST", `${pathA}/attempts/${oldAttempt.id}/answers`, memberA, {
        questionId: oldQuestion.id, selectedOptionId: randomUUID(),
      })).status, 400);
      assert.equal((await db.select().from(quizAnswers).where(eq(quizAnswers.attemptId, oldAttempt.id))).length, 0);
      assert.equal((await db.select().from(quizAttempts).where(eq(quizAttempts.id, oldAttempt.id)))[0]?.status, "in_progress");

      const answer = await request("POST", `${pathA}/attempts/${oldAttempt.id}/answers`, memberA, {
        questionId: oldQuestion.id, selectedOptionId: oldCorrectOption.id,
      });
      assert.equal(answer.status, 200);
      assert.equal((await request("POST", `${pathA}/attempts/${oldAttempt.id}/answers`, memberA, {
        questionId: oldQuestion.id, selectedOptionId: oldCorrectOption.id,
      })).status, 200);
      assert.equal((await db.select().from(quizAnswers).where(eq(quizAnswers.attemptId, oldAttempt.id))).length, 1);
      const [storedAnswer] = await db.select().from(quizAnswers).where(eq(quizAnswers.attemptId, oldAttempt.id));
      assert.equal(storedAnswer.selectedOptionId, null);
      assert.equal(storedAnswer.selectedOptionSnapshotId, oldCorrectOption.id);
      const inProgress = await (await request("GET", `${pathA}/attempts/${oldAttempt.id}`, memberA)).json();
      assert.equal(inProgress.attempt.answers[0].selectedOptionId, oldCorrectOption.id);
      assert.equal("isCorrect" in inProgress.attempt.answers[0], false);
      assert.equal("pointsAwarded" in inProgress.attempt.answers[0], false);

      const completed = await request("POST", `${pathA}/attempts/${oldAttempt.id}/complete`, memberA);
      assert.equal(completed.status, 200);
      const oldResult = (await completed.json()).attempt;
      assert.equal(oldResult.score, 2);
      assert.equal(oldResult.maxScore, 3);
      assert.equal(oldResult.percentage, 67);
      assert.equal(oldResult.isPassed, true);
      const [snapshotRow] = await db.select().from(quizAttemptSnapshots).where(eq(quizAttemptSnapshots.attemptId, oldAttempt.id));
      assert.equal(snapshotRow.snapshot.questions[0].text, oldQuestion.text);
      assert.equal(snapshotRow.snapshot.questions[0].options[0].isCorrect, true);
      assert.equal(snapshotRow.snapshot.passingScore, 60);
      assert.equal((await request("POST", `${pathA}/attempts/${oldAttempt.id}/answers`, memberA, {
        questionId: oldQuestion.id, selectedOptionId: oldCorrectOption.id,
      })).status, 409);

      const newStart = await request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, memberA2);
      assert.equal(newStart.status, 201);
      const newAttempt = await newStart.json();
      assert.equal(newAttempt.questions[0].text, "Edited after start");
      assert.equal(newAttempt.attempt.maxScore, 6);
      assert.equal("isCorrect" in newAttempt.questions[0].options[0], false);
      assert.equal((await db.select().from(quizAttemptSnapshots).where(eq(quizAttemptSnapshots.attemptId, newAttempt.attempt.id)))[0]?.snapshot.passingScore, 100);
    });

    await suite.test("legacy in-progress attempts are preserved but safely restarted", async () => {
      const legacyUser = await fixtures.user("quiz-legacy");
      await fixtures.member(churchA.id, legacyUser);
      const [legacy] = await db.insert(quizAttempts).values({
        churchId: churchA.id, quizId: quizA.id, userId: legacyUser, status: "in_progress",
        maxScore: 6, totalQuestions: 2,
      }).returning();
      const restarted = await request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, legacyUser);
      assert.equal(restarted.status, 201);
      const fresh = await restarted.json();
      assert.notEqual(fresh.attempt.id, legacy.id);
      assert.equal((await db.select().from(quizAttempts).where(eq(quizAttempts.id, legacy.id)))[0]?.status, "invalidated");
      assert.equal((await db.select().from(quizAttemptSnapshots).where(eq(quizAttemptSnapshots.attemptId, legacy.id))).length, 0);
      assert.equal((await db.select().from(quizAttemptSnapshots).where(eq(quizAttemptSnapshots.attemptId, fresh.attempt.id))).length, 1);
    });

    await suite.test("concurrent starts and completions preserve one final result", async () => {
      const starts = await Promise.all([
        request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, concurrentUser),
        request("POST", `${pathA}/quizzes/${quizA.id}/attempts`, concurrentUser),
      ]);
      assert.deepEqual(starts.map((response) => response.status), [201, 201]);
      const started = await Promise.all(starts.map((response) => response.json()));
      assert.equal(started[0].attempt.id, started[1].attempt.id);
      const attemptId = started[0].attempt.id;
      const activeRows = await db.select().from(quizAttempts).where(and(eq(quizAttempts.quizId, quizA.id), eq(quizAttempts.userId, concurrentUser)));
      assert.equal(activeRows.filter((row) => row.status === "in_progress").length, 1);
      assert.equal((await db.select().from(quizAttemptSnapshots).where(eq(quizAttemptSnapshots.attemptId, attemptId))).length, 1);
      const choice = started[0].questions[0];
      const submissions = await Promise.all([0, 1].map(() => request("POST", `${pathA}/attempts/${attemptId}/answers`, concurrentUser, {
        questionId: choice.id, selectedOptionId: choice.options[0].id,
      })));
      assert.deepEqual(submissions.map((response) => response.status), [200, 200]);
      assert.equal((await db.select().from(quizAnswers).where(eq(quizAnswers.attemptId, attemptId))).length, 1);
      const completions = await Promise.all([
        request("POST", `${pathA}/attempts/${attemptId}/complete`, concurrentUser),
        request("POST", `${pathA}/attempts/${attemptId}/complete`, concurrentUser),
      ]);
      assert.deepEqual(completions.map((response) => response.status), [200, 200]);
      const results = await Promise.all(completions.map((response) => response.json()));
      assert.equal(results[0].attempt.id, results[1].attempt.id);
      assert.equal(results[0].attempt.score, results[1].attempt.score);
      assert.equal((await db.select().from(quizAnswers).where(eq(quizAnswers.attemptId, attemptId))).length, 1);
      assert.equal((await db.select().from(quizAttempts).where(eq(quizAttempts.id, attemptId)))[0]?.status, "completed");
    });
  } finally {
    try {
      await fixtures.cleanup();
    } finally {
      await auth.close();
    }
  }
});
