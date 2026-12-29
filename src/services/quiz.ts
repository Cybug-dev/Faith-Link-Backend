import { eq, and, isNull, inArray, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  quizzes,
  quizQuestions,
  quizOptions,
  quizAttempts,
  quizAnswers,
  quizAttemptSnapshots,
  lessons,
  type Quiz,
  type QuizQuestion,
  type QuizOption,
  type QuizAttempt,
  type QuizAnswer,
} from "../db/schema.js";
import type { CreateQuizInput, UpdateQuizInput } from "../validation/quiz.js";
import { syncUserAchievements } from "./progress.js";
import { assertSingleCorrectOption, createAttemptSnapshot, publicAttemptQuestions } from "./quiz-snapshot.js";

// ---------------------------------------------------------------------------
// Read types
// ---------------------------------------------------------------------------

export type QuizWithQuestions = Quiz & {
  questions: (QuizQuestion & { options: QuizOption[] })[];
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Fetches all non-deleted questions with their options for a quiz.
 * Used internally and by the GET detail endpoint.
 */
async function fetchQuestionsWithOptions(
  quizId: string,
  database: Pick<typeof db, "select"> = db
): Promise<(QuizQuestion & { options: QuizOption[] })[]> {
  const questions = await database
    .select()
    .from(quizQuestions)
    .where(and(eq(quizQuestions.quizId, quizId), isNull(quizQuestions.deletedAt)));

  if (questions.length === 0) return [];

  const questionIds = questions.map((q) => q.id);
  const options = await database
    .select()
    .from(quizOptions)
    .where(inArray(quizOptions.questionId, questionIds));

  // Group options by questionId
  const optionsByQuestion = new Map<string, QuizOption[]>();
  for (const opt of options) {
    const bucket = optionsByQuestion.get(opt.questionId) ?? [];
    bucket.push(opt);
    optionsByQuestion.set(opt.questionId, bucket);
  }

  return questions.map((q) => ({
    ...q,
    options: (optionsByQuestion.get(q.id) ?? []).sort((a, b) => a.orderIndex - b.orderIndex),
  }));
}

// ---------------------------------------------------------------------------
// Service functions
// ---------------------------------------------------------------------------

/**
 * Lists all non-deleted quizzes for a church, without nested questions.
 * Leaders see all statuses; members only see 'published'.
 *
 * @param churchId  - UUID of the tenant church
 * @param isLeader  - true for admin/pastor/leader roles
 */
export async function listQuizzes(churchId: string, isLeader: boolean): Promise<Quiz[]> {
  return db
    .select()
    .from(quizzes)
    .where(
      and(
        eq(quizzes.churchId, churchId),
        isNull(quizzes.deletedAt),
        isLeader ? undefined : eq(quizzes.status, "published")
      )
    );
}

/**
 * Fetches a single quiz with all its non-deleted questions and options.
 * Returns null when not found or soft-deleted.
 * If sanitizeForTaking is true, strips isCorrect from options so members cannot cheat.
 *
 * @param quizId   - UUID of the quiz
 * @param churchId - UUID of the tenant church (tenant isolation guard)
 * @param sanitizeForTaking - whether to hide isCorrect
 */
export async function getQuiz(
  quizId: string,
  churchId: string,
  sanitizeForTaking = false
): Promise<QuizWithQuestions | null> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.id, quizId), eq(quizzes.churchId, churchId), isNull(quizzes.deletedAt)))
    .limit(1);

  if (!quiz) return null;

  const questions = await fetchQuestionsWithOptions(quizId);

  if (sanitizeForTaking) {
    const sanitizedQuestions = questions.map((q) => ({
      ...q,
      options: q.options.map(({ isCorrect, ...opt }) => opt as QuizOption),
    }));
    return { ...quiz, questions: sanitizedQuestions };
  }

  return { ...quiz, questions };
}

/**
 * Creates a quiz with its questions and options in a single transaction.
 * Options are inserted immediately after each question so FKs are satisfied
 * inside the same transaction.
 *
 * @param churchId - UUID of the tenant church
 * @param userId   - ID of the authoring user
 * @param input    - Validated create payload
 */
export async function createQuiz(
  churchId: string,
  userId: string,
  input: CreateQuizInput
): Promise<QuizWithQuestions> {
  return db.transaction(async (tx) => {
    if (input.lessonId) {
      const [lesson] = await tx.select({ status: lessons.status }).from(lessons)
        .where(and(eq(lessons.id, input.lessonId), eq(lessons.churchId, churchId))).limit(1);
      if (!lesson || lesson.status === "archived" || (input.status === "published" && lesson.status !== "published")) {
        throw new Error("BAD_REQUEST: Lesson is not available in this church");
      }
    }

    // 1. Insert the quiz row
    const [quiz] = await tx
      .insert(quizzes)
      .values({
        churchId,
        lessonId: input.lessonId ?? null,
        title: input.title,
        description: input.description ?? null,
        status: input.status,
        passingScore: input.passingScore ?? null,
        orderIndex: input.orderIndex,
        createdBy: userId,
      })
      .returning();

    // 2. Insert questions and their options sequentially within the transaction
    const createdQuestions: (QuizQuestion & { options: QuizOption[] })[] = [];

    for (const qInput of input.questions) {
      assertSingleCorrectOption(qInput.options);
      const [question] = await tx
        .insert(quizQuestions)
        .values({
          quizId: quiz.id,
          text: qInput.text,
          pointValue: qInput.pointValue,
          orderIndex: qInput.orderIndex,
        })
        .returning();

      const createdOptions = await tx
        .insert(quizOptions)
        .values(
          qInput.options.map((opt) => ({
            questionId: question.id,
            text: opt.text,
            isCorrect: opt.isCorrect,
            orderIndex: opt.orderIndex,
          }))
        )
        .returning();

      createdQuestions.push({ ...question, options: createdOptions });
    }

    return { ...quiz, questions: createdQuestions };
  });
}

/**
 * Updates quiz metadata and optionally replaces its question set.
 *
 * When `input.questions` is provided the full replace strategy is used:
 * - Questions in the payload that carry an `id` are updated in-place.
 * - Questions without an `id` are inserted as new rows.
 * - Existing questions whose `id` is absent from the payload are soft-deleted
 *   (deletedAt = now). Their options remain intact for Phase 6 audit.
 * - Supplied option IDs must belong to the question; omitted fields are read
 *   from the original option before the question's option set is replaced.
 *
 * @param quiz    - Existing quiz row (already fetched and tenant-verified)
 * @param input   - Validated update payload
 */
export async function updateQuiz(
  quiz: Quiz,
  input: UpdateQuizInput
): Promise<QuizWithQuestions> {
  return db.transaction(async (tx) => {
    const [currentQuiz] = await tx.select().from(quizzes)
      .where(and(eq(quizzes.id, quiz.id), eq(quizzes.churchId, quiz.churchId), isNull(quizzes.deletedAt)))
      .limit(1).for("update");
    if (!currentQuiz) throw new Error("NOT_FOUND: Quiz not found in this church");

    const nextStatus = input.status ?? currentQuiz.status;
    const nextLessonId = input.lessonId === undefined ? currentQuiz.lessonId : input.lessonId;
    if (nextLessonId) {
      const [lesson] = await tx.select({ status: lessons.status }).from(lessons)
        .where(and(eq(lessons.id, nextLessonId), eq(lessons.churchId, quiz.churchId))).limit(1);
      if (!lesson || lesson.status === "archived" || (nextStatus === "published" && lesson.status !== "published")) {
        throw new Error("BAD_REQUEST: Lesson is not available in this church");
      }
    }

    // 1. Update quiz metadata if any top-level fields changed
    const metaUpdate: Partial<typeof quizzes.$inferInsert> = {};
    if (input.title !== undefined) metaUpdate.title = input.title;
    if (input.description !== undefined) metaUpdate.description = input.description ?? null;
    if (input.status !== undefined) metaUpdate.status = input.status;
    if (input.lessonId !== undefined) metaUpdate.lessonId = input.lessonId ?? null;
    if (input.passingScore !== undefined) metaUpdate.passingScore = input.passingScore ?? null;
    if (input.orderIndex !== undefined) metaUpdate.orderIndex = input.orderIndex;

    let updatedQuiz = currentQuiz;
    if (Object.keys(metaUpdate).length > 0) {
      const [row] = await tx
        .update(quizzes)
        .set({ ...metaUpdate, updatedAt: new Date() })
        .where(and(eq(quizzes.id, quiz.id), eq(quizzes.churchId, quiz.churchId)))
        .returning();
      updatedQuiz = row;
    }

    // 2. If questions not provided, just reload and return
    if (!input.questions) {
      const questions = await fetchQuestionsWithOptions(quiz.id, tx);
      if (nextStatus === "published") createAttemptSnapshot(updatedQuiz, questions);
      return { ...updatedQuiz, questions };
    }

    // 3. Full question-set replace
    const incomingIds = input.questions
      .map((q) => q.id)
      .filter((id): id is string => Boolean(id));

    // Fetch currently active question IDs
    const existingRows = await tx
      .select({ id: quizQuestions.id })
      .from(quizQuestions)
      .where(and(eq(quizQuestions.quizId, quiz.id), isNull(quizQuestions.deletedAt)));

    const existingIds = existingRows.map((r) => r.id);
    if (new Set(incomingIds).size !== incomingIds.length || incomingIds.some((id) => !existingIds.includes(id))) {
      throw new Error("BAD_REQUEST: Question does not belong to this quiz");
    }
    const toSoftDelete = existingIds.filter((id) => !incomingIds.includes(id));

    if (toSoftDelete.length > 0) {
      await tx
        .update(quizQuestions)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(quizQuestions.quizId, quiz.id), inArray(quizQuestions.id, toSoftDelete)));
    }

    const updatedQuestions: (QuizQuestion & { options: QuizOption[] })[] = [];

    for (const qInput of input.questions) {
      let question: QuizQuestion;

      if (qInput.id) {
        // Update existing question
        const patch: Partial<typeof quizQuestions.$inferInsert> = { updatedAt: new Date() };
        if (qInput.text !== undefined) patch.text = qInput.text;
        if (qInput.pointValue !== undefined) patch.pointValue = qInput.pointValue;
        if (qInput.orderIndex !== undefined) patch.orderIndex = qInput.orderIndex;

        const [updated] = await tx
          .update(quizQuestions)
          .set(patch)
          .where(and(eq(quizQuestions.id, qInput.id), eq(quizQuestions.quizId, quiz.id), isNull(quizQuestions.deletedAt)))
          .returning();
        if (!updated) throw new Error("BAD_REQUEST: Question does not belong to this quiz");
        question = updated;
      } else {
        if (!qInput.text || !qInput.options) throw new Error("BAD_REQUEST: New questions require text and options");
        // Insert new question
        const [inserted] = await tx
          .insert(quizQuestions)
          .values({
            quizId: quiz.id,
            text: qInput.text,
            pointValue: qInput.pointValue ?? 1,
            orderIndex: qInput.orderIndex ?? 0,
          })
          .returning();
        question = inserted;
      }

      // Resolve supplied IDs before replacement so an unrelated option cannot be used as an update target.
      if (qInput.options !== undefined) {
        const previousOptions = await tx.select().from(quizOptions).where(eq(quizOptions.questionId, question.id));
        const previousById = new Map(previousOptions.map((option) => [option.id, option]));
        const optionIds = qInput.options.map((option) => option.id).filter((id): id is string => Boolean(id));
        if (new Set(optionIds).size !== optionIds.length) throw new Error("BAD_REQUEST: Duplicate option ID");
        const resolvedOptions = qInput.options.map((option) => {
          const previous = option.id ? previousById.get(option.id) : undefined;
          if (option.id && !previous) throw new Error("BAD_REQUEST: Option does not belong to this question");
          if (!option.text && !previous) throw new Error("BAD_REQUEST: New options require text");
          return {
            questionId: question.id,
            text: option.text ?? previous!.text,
            isCorrect: option.isCorrect ?? previous?.isCorrect ?? false,
            orderIndex: option.orderIndex ?? previous?.orderIndex ?? 0,
          };
        });
        assertSingleCorrectOption(resolvedOptions);
        await tx.delete(quizOptions).where(eq(quizOptions.questionId, question.id));
        const newOptions = await tx
          .insert(quizOptions)
          .values(resolvedOptions)
          .returning();
        updatedQuestions.push({ ...question, options: newOptions });
      } else {
        // Keep existing options unchanged
        const existingOptions = await tx
          .select()
          .from(quizOptions)
          .where(eq(quizOptions.questionId, question.id));
        assertSingleCorrectOption(existingOptions);
        updatedQuestions.push({ ...question, options: existingOptions });
      }
    }

    createAttemptSnapshot(updatedQuiz, updatedQuestions);
    return { ...updatedQuiz, questions: updatedQuestions };
  });
}

/**
 * Soft-deletes a quiz. Questions and options remain in the database
 * to support Phase 6 historical attempt lookup.
 *
 * @param quizId - UUID of the quiz to soft-delete
 */
export async function softDeleteQuiz(quizId: string): Promise<void> {
  await db
    .update(quizzes)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(quizzes.id, quizId));
}

// ---------------------------------------------------------------------------
// Attempt & Answer Service Functions
// ---------------------------------------------------------------------------

export type AttemptWithAnswers = QuizAttempt & {
  quizTitle: string;
  answers: Array<Omit<QuizAnswer, "selectedOptionSnapshotId" | "isCorrect" | "pointsAwarded"> &
    Partial<Pick<QuizAnswer, "isCorrect" | "pointsAwarded">>>;
};

/**
 * Starts a new quiz attempt for a member.
 * If an active in_progress attempt already exists for this user and quiz, returns it.
 */
export async function startQuizAttempt(
  churchId: string,
  quizId: string,
  userId: string,
  isLeader: boolean
): Promise<{ attempt: QuizAttempt; questions: ReturnType<typeof publicAttemptQuestions> }> {
  return db.transaction(async (tx) => {
    // Quiz edits acquire this same lock, so the copied questions and scoring rules agree.
    const [quiz] = await tx.select().from(quizzes)
      .where(and(eq(quizzes.id, quizId), eq(quizzes.churchId, churchId), isNull(quizzes.deletedAt),
        isLeader ? undefined : eq(quizzes.status, "published")))
      .limit(1).for("update");
    if (!quiz) throw new Error("NOT_FOUND: Quiz not found or not available");

    const [existingAttempt] = await tx.select().from(quizAttempts)
      .where(and(eq(quizAttempts.churchId, churchId), eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.userId, userId), eq(quizAttempts.status, "in_progress"))).limit(1);
    if (existingAttempt) {
      const [frozen] = await tx.select().from(quizAttemptSnapshots)
        .where(eq(quizAttemptSnapshots.attemptId, existingAttempt.id)).limit(1);
      if (frozen) return { attempt: existingAttempt, questions: publicAttemptQuestions(frozen.snapshot) };
      // Pre-migration attempts cannot be reconstructed from mutable quiz rows.
      await tx.update(quizAttempts).set({ status: "invalidated", updatedAt: new Date() })
        .where(and(eq(quizAttempts.id, existingAttempt.id), eq(quizAttempts.status, "in_progress")));
    }

    const questions = await fetchQuestionsWithOptions(quizId, tx);
    const snapshot = createAttemptSnapshot(quiz, questions);
    const maxScore = snapshot.questions.reduce((sum, question) => sum + question.pointValue, 0);
    const [newAttempt] = await tx.insert(quizAttempts).values({
      churchId, quizId, userId, status: "in_progress", maxScore,
      totalQuestions: snapshot.questions.length, startedAt: new Date(),
    }).onConflictDoNothing().returning();
    if (!newAttempt) {
      const [winner] = await tx.select().from(quizAttempts)
        .where(and(eq(quizAttempts.quizId, quizId), eq(quizAttempts.userId, userId),
          eq(quizAttempts.status, "in_progress"))).limit(1);
      if (!winner) throw new Error("CONFLICT: Attempt start is already in progress");
      const [frozen] = await tx.select().from(quizAttemptSnapshots)
        .where(eq(quizAttemptSnapshots.attemptId, winner.id)).limit(1);
      if (!frozen) throw new Error("CONFLICT: Attempt snapshot is not available yet");
      return { attempt: winner, questions: publicAttemptQuestions(frozen.snapshot) };
    }
    await tx.insert(quizAttemptSnapshots).values({ attemptId: newAttempt.id, snapshot });
    return { attempt: newAttempt, questions: publicAttemptQuestions(snapshot) };
  });
}

/**
 * Fetches an attempt by ID with tenant and ownership guards.
 */
export async function getQuizAttempt(
  attemptId: string,
  churchId: string,
  userId: string,
  isLeader: boolean
): Promise<AttemptWithAnswers | null> {
  const [attempt] = await db
    .select({
      attempt: quizAttempts,
      quizTitle: quizzes.title,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(
      and(
        eq(quizAttempts.id, attemptId),
        eq(quizAttempts.churchId, churchId),
        isLeader ? undefined : eq(quizAttempts.userId, userId)
      )
    )
    .limit(1);

  if (!attempt) return null;

  const answers = await db
    .select()
    .from(quizAnswers)
    .where(eq(quizAnswers.attemptId, attemptId));

  // The snapshot choice ID survives option replacement; hide grading until completion.
  const sanitizedAnswers = answers.map(({ selectedOptionSnapshotId, isCorrect, pointsAwarded, ...answer }) => {
    const visible = { ...answer, selectedOptionId: selectedOptionSnapshotId ?? answer.selectedOptionId };
    return attempt.attempt.status === "in_progress" ? visible : { ...visible, isCorrect, pointsAwarded };
  });

  return {
    ...attempt.attempt,
    quizTitle: attempt.quizTitle,
    answers: sanitizedAnswers,
  };
}

/**
 * Submits an answer for a question in an active attempt.
 * Evaluates correctness server-side and stores points.
 */
export async function submitQuizAnswer(
  attemptId: string,
  churchId: string,
  userId: string,
  questionId: string,
  selectedOptionId: string
): Promise<{ message: string; answer: Partial<QuizAnswer> }> {
  return db.transaction(async (tx) => {
    // Completion takes the same row lock, preventing an answer from landing after scoring.
    const [attempt] = await tx.select().from(quizAttempts)
      .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.churchId, churchId),
        eq(quizAttempts.userId, userId))).limit(1).for("update");
    if (!attempt) throw new Error("NOT_FOUND: Attempt not found");
    if (attempt.status !== "in_progress") throw new Error(`CONFLICT: Attempt is already ${attempt.status}`);

    const [frozen] = await tx.select().from(quizAttemptSnapshots)
      .where(eq(quizAttemptSnapshots.attemptId, attempt.id)).limit(1);
    if (!frozen) throw new Error("CONFLICT: Legacy attempt cannot be scored safely; start again");
    const question = frozen.snapshot.questions.find((item) => item.id === questionId);
    if (!question) throw new Error("BAD_REQUEST: Invalid question ID for this attempt");
    assertSingleCorrectOption(question.options);
    const option = question.options.find((item) => item.id === selectedOptionId);
    if (!option) throw new Error("BAD_REQUEST: Invalid option ID for this question");

    // Snapshot-backed answers do not depend on a mutable option row or its FK.
    const pointsAwarded = option.isCorrect ? question.pointValue : 0;
    const [saved] = await tx.insert(quizAnswers).values({
      attemptId, questionId, selectedOptionId: null,
      selectedOptionSnapshotId: selectedOptionId,
      isCorrect: option.isCorrect, pointsAwarded, submittedAt: new Date(),
    }).onConflictDoUpdate({
      target: [quizAnswers.attemptId, quizAnswers.questionId],
      set: {
        selectedOptionId: null,
        selectedOptionSnapshotId: selectedOptionId,
        isCorrect: option.isCorrect, pointsAwarded, submittedAt: new Date(),
      },
    }).returning();

    return {
      message: "Answer recorded successfully",
      answer: {
        id: saved.id, attemptId: saved.attemptId, questionId: saved.questionId,
        selectedOptionId, submittedAt: saved.submittedAt,
      },
    };
  });
}

/**
 * Completes an attempt, authoritatively computing score and pass/fail status.
 * Idempotent: completing an already completed attempt returns existing result.
 */
export async function completeQuizAttempt(
  attemptId: string,
  churchId: string,
  userId: string
): Promise<QuizAttempt> {
  const result = await db.transaction(async (tx) => {
    const [attempt] = await tx.select().from(quizAttempts)
      .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.churchId, churchId),
        eq(quizAttempts.userId, userId))).limit(1).for("update");
    if (!attempt) throw new Error("NOT_FOUND: Attempt not found");
    if (attempt.status === "completed") return { attempt, didComplete: false };
    if (attempt.status !== "in_progress") throw new Error(`CONFLICT: Attempt is already ${attempt.status}`);

    const [frozen] = await tx.select().from(quizAttemptSnapshots)
      .where(eq(quizAttemptSnapshots.attemptId, attemptId)).limit(1);
    if (!frozen) throw new Error("CONFLICT: Legacy attempt cannot be scored safely; start again");
    const snapshot = frozen.snapshot;
    if (snapshot.quizId !== attempt.quizId || snapshot.version !== 1) {
      throw new Error("CONFLICT: Attempt snapshot is invalid");
    }
    const answers = await tx.select().from(quizAnswers).where(eq(quizAnswers.attemptId, attemptId));
    let score = 0;
    let correctCount = 0;
    for (const answer of answers) {
      const question = snapshot.questions.find((item) => item.id === answer.questionId);
      const option = question?.options.find((item) => item.id === (answer.selectedOptionSnapshotId ?? answer.selectedOptionId));
      if (!question || !option) throw new Error("CONFLICT: Attempt answer does not match its snapshot");
      assertSingleCorrectOption(question.options);
      if (option.isCorrect) {
        score += question.pointValue;
        correctCount++;
      }
    }
    const maxScore = snapshot.questions.reduce((sum, question) => sum + question.pointValue, 0);
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const isPassed = snapshot.passingScore !== null ? percentage >= snapshot.passingScore : true;

    const [completed] = await tx
      .update(quizAttempts)
      .set({
        status: "completed",
        score,
        maxScore,
        percentage,
        correctCount,
        totalQuestions: snapshot.questions.length,
        isPassed,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.status, "in_progress")))
      .returning();
    if (!completed) throw new Error("CONFLICT: Attempt was completed concurrently");
    return { attempt: completed, didComplete: true };
  });

  if (result.didComplete) {
    syncUserAchievements(userId).catch((err) =>
      console.error("Error evaluating achievements on quiz completion:", err)
    );
  }

  return result.attempt;
}

/**
 * Returns a user's quiz attempt history.
 */
export async function getUserQuizHistory(
  userId: string,
  churchId?: string
): Promise<(QuizAttempt & { quizTitle: string })[]> {
  const rows = await db
    .select({
      attempt: quizAttempts,
      quizTitle: quizzes.title,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(
      and(
        eq(quizAttempts.userId, userId),
        churchId ? eq(quizAttempts.churchId, churchId) : undefined
      )
    )
    .orderBy(desc(quizAttempts.startedAt));

  return rows.map((r) => ({
    ...r.attempt,
    quizTitle: r.quizTitle,
  }));
}

/**
 * Returns all attempts for a quiz (leader view).
 */
export async function getQuizAttemptsForLeader(
  quizId: string,
  churchId: string
): Promise<QuizAttempt[]> {
  return db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.quizId, quizId), eq(quizAttempts.churchId, churchId)))
    .orderBy(desc(quizAttempts.startedAt));
}

