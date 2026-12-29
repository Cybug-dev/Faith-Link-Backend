import type { Quiz, QuizAttemptSnapshot, QuizOption, QuizQuestion } from "../db/schema.js";

export type QuestionWithOptions = QuizQuestion & { options: QuizOption[] };

/** Rejects an ambiguous answer key before content is published or attempted. */
export function assertSingleCorrectOption(options: ReadonlyArray<{ isCorrect: boolean }>): void {
  if (options.length < 2 || options.filter((option) => option.isCorrect).length !== 1) {
    throw new Error("BAD_REQUEST: Each question must have exactly one correct option");
  }
}

/** Freezes every field needed to display and score an attempt after quiz edits. */
export function createAttemptSnapshot(
  quiz: Quiz,
  questions: QuestionWithOptions[]
): QuizAttemptSnapshot {
  if (questions.length === 0) throw new Error("BAD_REQUEST: Quiz has no questions available");
  return {
    version: 1,
    quizId: quiz.id,
    quizTitle: quiz.title,
    passingScore: quiz.passingScore,
    questions: [...questions]
      .sort((a, b) => a.orderIndex - b.orderIndex || a.id.localeCompare(b.id))
      .map((question) => {
        assertSingleCorrectOption(question.options);
        return {
          id: question.id,
          quizId: question.quizId,
          text: question.text,
          pointValue: question.pointValue,
          orderIndex: question.orderIndex,
          createdAt: question.createdAt.toISOString(),
          updatedAt: question.updatedAt.toISOString(),
          deletedAt: question.deletedAt?.toISOString() ?? null,
          options: [...question.options]
            .sort((a, b) => a.orderIndex - b.orderIndex || a.id.localeCompare(b.id))
            .map((option) => ({
              id: option.id,
              questionId: option.questionId,
              text: option.text,
              isCorrect: option.isCorrect,
              orderIndex: option.orderIndex,
              createdAt: option.createdAt.toISOString(),
              updatedAt: option.updatedAt.toISOString(),
            })),
        };
      }),
  };
}

/** Return the captured presentation while keeping the answer key server-only. */
export function publicAttemptQuestions(snapshot: QuizAttemptSnapshot) {
  return snapshot.questions.map((question) => ({
    ...question,
    options: question.options.map(({ isCorrect, ...option }) => option),
  }));
}
