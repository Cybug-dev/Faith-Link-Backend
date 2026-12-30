import {
  pgTable,
  text,
  varchar,
  timestamp,
  uuid,
  integer,
  boolean,
  jsonb,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * User Profiles in public schema.
 * Extends the managed identity in `neon_auth.user` with FaithLink profile attributes.
 */
export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  displayName: varchar("display_name", { length: 100 }).notNull(),
  bio: text("bio"),
  avatarUrl: text("avatar_url"),
  phoneNumber: varchar("phone_number", { length: 25 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Churches (Tenants) in public schema.
 * Root multi-tenant boundary for communities, branches, and youth ministries.
 */
export const churches = pgTable(
  "churches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull().unique(),
    description: text("description"),
    logoUrl: text("logo_url"),
    address: text("address"),
    city: varchar("city", { length: 100 }),
    country: varchar("country", { length: 100 }),
    /** Display-only overrides keyed by system role, e.g. { "leader": "Deacon" }. Never affects permissions. */
    roleLabels: jsonb("role_labels").$type<Partial<Record<string, string>>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("churches_slug_idx").on(table.slug),
  ]
);

/**
 * Church Memberships in public schema.
 * Maps authenticated user profiles to churches with role-based access control.
 */
export const churchMembers = pgTable(
  "church_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    churchId: uuid("church_id")
      .notNull()
      .references(() => churches.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    role: varchar("role", { length: 50 }).notNull().default("member"),
    status: varchar("status", { length: 50 }).notNull().default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
    /**
     * The one protected admin per church: cannot be demoted, removed, or leave
     * until the flag is handed over through a primary transfer.
     */
    isPrimaryAdmin: boolean("is_primary_admin").notNull().default(false),
  },
  (table) => [
    uniqueIndex("church_members_church_user_idx").on(table.churchId, table.userId),
    index("church_members_user_idx").on(table.userId),
    index("church_members_church_idx").on(table.churchId),
    uniqueIndex("church_members_one_primary_idx")
      .on(table.churchId)
      .where(sql`${table.isPrimaryAdmin}`),
    check("church_members_role_valid", sql`${table.role} IN ('admin', 'pastor', 'leader', 'member')`),
    check("church_members_status_valid", sql`${table.status} IN ('active', 'left', 'removed')`),
    check(
      "church_members_primary_is_admin",
      sql`NOT ${table.isPrimaryAdmin} OR (${table.role} = 'admin' AND ${table.status} = 'active')`
    ),
  ]
);

/**
 * Primary-admin transfer offers. Two-step: the primary admin offers, the target accepts.
 * At most one pending offer per church (partial unique index).
 */
export const churchPrimaryTransfers = pgTable(
  "church_primary_transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    churchId: uuid("church_id")
      .notNull()
      .references(() => churches.id, { onDelete: "cascade" }),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    /** pending | accepted | cancelled | expired */
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("church_primary_transfers_one_pending_idx")
      .on(table.churchId)
      .where(sql`${table.status} = 'pending'`),
    index("church_primary_transfers_to_user_idx").on(table.toUserId),
  ]
);

/**
 * Lessons in public schema.
 * Spiritual learning material and courses scoped to church tenants.
 */
export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    churchId: uuid("church_id")
      .references(() => churches.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull(),
    summary: text("summary"),
    category: varchar("category", { length: 100 }),
    series: varchar("series", { length: 100 }),
    topic: varchar("topic", { length: 100 }),
    coverImageUrl: text("cover_image_url"),
    content: text("content").notNull(),
    status: varchar("status", { length: 50 }).notNull().default("draft"), // 'draft' | 'published' | 'archived'
    orderIndex: integer("order_index").notNull().default(0),
    createdBy: text("created_by")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("lessons_church_slug_idx").on(table.churchId, table.slug),
    uniqueIndex("lessons_global_slug_idx").on(table.slug).where(sql`${table.churchId} IS NULL`),
    index("lessons_church_idx").on(table.churchId),
    index("lessons_status_idx").on(table.status),
  ]
);

/** A lesson's draft and historical published content. Published rows are never edited. */
export const lessonRevisions = pgTable("lesson_revisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  status: varchar("status", { length: 20 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  summary: text("summary"),
  category: varchar("category", { length: 100 }),
  series: varchar("series", { length: 100 }),
  topic: varchar("topic", { length: 100 }),
  coverImageUrl: text("cover_image_url"),
  sections: jsonb("sections").$type<Array<{ id: string; title: string; body: string; scriptureReferences: string[]; orderIndex: number }>>().notNull(),
  authorId: text("author_id").references(() => profiles.userId, { onDelete: "set null" }),
  publishedBy: text("published_by").references(() => profiles.userId, { onDelete: "set null" }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("lesson_revisions_lesson_number_idx").on(table.lessonId, table.number),
  uniqueIndex("lesson_revisions_one_draft_idx").on(table.lessonId).where(sql`${table.status} = 'draft'`),
  check("lesson_revisions_status_valid", sql`${table.status} IN ('draft', 'published')`),
]);

/** Private original documents belong to one lesson revision, never to a public URL. */
export const lessonDocuments = pgTable("lesson_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id").notNull().references(() => churches.id, { onDelete: "cascade" }),
  lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
  revisionId: uuid("revision_id").notNull().references(() => lessonRevisions.id, { onDelete: "cascade" }),
  uploadedBy: text("uploaded_by").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
  objectKey: text("object_key").notNull(),
  originalName: varchar("original_name", { length: 255 }).notNull(),
  mediaType: varchar("media_type", { length: 100 }).notNull(),
  byteSize: integer("byte_size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("lesson_documents_object_key_idx").on(table.objectKey),
  index("lesson_documents_revision_idx").on(table.revisionId),
  index("lesson_documents_church_idx").on(table.churchId),
]);

/** One reading position per learner and published revision. */
export const lessonReadingProgress = pgTable("lesson_reading_progress", {
  id: uuid("id").defaultRandom().primaryKey(),
  lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
  revisionId: uuid("revision_id").notNull().references(() => lessonRevisions.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
  sectionId: uuid("section_id"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("lesson_reading_progress_revision_user_idx").on(table.revisionId, table.userId),
  index("lesson_reading_progress_user_idx").on(table.userId),
]);

/**
 * Lesson Completions in public schema.
 * Tracks member progress and lesson completions per user and church.
 */
export const lessonCompletions = pgTable(
  "lesson_completions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    revisionId: uuid("revision_id").references(() => lessonRevisions.id, { onDelete: "set null" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    churchId: uuid("church_id")
      .references(() => churches.id, { onDelete: "cascade" }),
    completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("lesson_completions_legacy_lesson_user_idx").on(table.lessonId, table.userId).where(sql`${table.revisionId} IS NULL`),
    uniqueIndex("lesson_completions_revision_user_idx").on(table.revisionId, table.userId).where(sql`${table.revisionId} IS NOT NULL`),
    index("lesson_completions_user_idx").on(table.userId),
    index("lesson_completions_church_idx").on(table.churchId),
  ]
);

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Church = typeof churches.$inferSelect;
export type NewChurch = typeof churches.$inferInsert;
export type ChurchMember = typeof churchMembers.$inferSelect;
export type NewChurchMember = typeof churchMembers.$inferInsert;
export type ChurchPrimaryTransfer = typeof churchPrimaryTransfers.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type NewLesson = typeof lessons.$inferInsert;
export type LessonCompletion = typeof lessonCompletions.$inferSelect;
export type NewLessonCompletion = typeof lessonCompletions.$inferInsert;

/**
 * Quizzes in public schema.
 * Church-scoped quizzes, optionally linked to a lesson.
 * passingScore is a seam for Phase 6 scoring; null means no pass threshold enforced.
 * deletedAt enables soft-delete so historical quiz_attempts (Phase 6) remain intact.
 */
export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    churchId: uuid("church_id")
      .notNull()
      .references(() => churches.id, { onDelete: "cascade" }),
    /** Optional: link quiz to a specific lesson for curriculum flow. */
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    /** draft | published | archived — mirrors lessons.status pattern. */
    status: varchar("status", { length: 50 }).notNull().default("draft"),
    /** Seam for Phase 6 scoring: 0–100 percentage threshold, null = ungraded. */
    passingScore: integer("passing_score"),
    orderIndex: integer("order_index").notNull().default(0),
    createdBy: text("created_by")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    /** Soft-delete: preserves historical attempt data from Phase 6. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("quizzes_church_idx").on(table.churchId),
    index("quizzes_lesson_idx").on(table.lessonId),
    index("quizzes_status_idx").on(table.status),
  ]
);

/**
 * Quiz Questions in public schema.
 * Ordered questions within a quiz. Hard-deleted with parent quiz (cascade).
 * pointValue is a seam for Phase 6 weighted scoring; default 1.
 */
export const quizQuestions = pgTable(
  "quiz_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    /** Seam for Phase 6: points awarded for a correct answer. */
    pointValue: integer("point_value").notNull().default(1),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    /** Soft-delete: retains question text in historical attempt records. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("quiz_questions_quiz_idx").on(table.quizId),
  ]
);

/**
 * Quiz Options in public schema.
 * Answer choices for a quiz question. isCorrect drives Phase 6 answer scoring.
 * Hard-deleted with parent question (cascade).
 */
export const quizOptions = pgTable(
  "quiz_options",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => quizQuestions.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    /** True for the correct answer choice(s); consumed by Phase 6 scoring. */
    isCorrect: boolean("is_correct").notNull().default(false),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("quiz_options_question_idx").on(table.questionId),
  ]
);

export type Quiz = typeof quizzes.$inferSelect;
export type NewQuiz = typeof quizzes.$inferInsert;
export type QuizQuestion = typeof quizQuestions.$inferSelect;
export type NewQuizQuestion = typeof quizQuestions.$inferInsert;
export type QuizOption = typeof quizOptions.$inferSelect;
export type NewQuizOption = typeof quizOptions.$inferInsert;

/**
 * Quiz Attempts in public schema.
 * Represents a member's attempt at taking a church quiz.
 * Implements attempt lifecycle: 'in_progress' | 'completed' | 'expired' | 'abandoned' | 'invalidated'.
 */
export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    churchId: uuid("church_id")
      .notNull()
      .references(() => churches.id, { onDelete: "cascade" }),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    status: varchar("status", { length: 50 }).notNull().default("in_progress"),
    score: integer("score"),
    maxScore: integer("max_score"),
    percentage: integer("percentage"),
    correctCount: integer("correct_count"),
    totalQuestions: integer("total_questions"),
    isPassed: boolean("is_passed"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("quiz_attempts_church_idx").on(table.churchId),
    index("quiz_attempts_quiz_idx").on(table.quizId),
    index("quiz_attempts_user_idx").on(table.userId),
    index("quiz_attempts_status_idx").on(table.status),
    uniqueIndex("quiz_attempts_one_in_progress_idx")
      .on(table.quizId, table.userId)
      .where(sql`${table.status} = 'in_progress'`),
  ]
);

/** An attempt's server-only grading material, frozen before the attempt is returned. */
export type QuizAttemptSnapshot = {
  version: 1;
  quizId: string;
  quizTitle: string;
  passingScore: number | null;
  questions: Array<{
    id: string;
    quizId: string;
    text: string;
    pointValue: number;
    orderIndex: number;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
    options: Array<{
      id: string;
      questionId: string;
      text: string;
      isCorrect: boolean;
      orderIndex: number;
      createdAt: string;
      updatedAt: string;
    }>;
  }>;
};

/** Kept separate from quiz_attempts so normal attempt responses cannot leak answers. */
export const quizAttemptSnapshots = pgTable("quiz_attempt_snapshots", {
  attemptId: uuid("attempt_id")
    .primaryKey()
    .references(() => quizAttempts.id, { onDelete: "cascade" }),
  snapshot: jsonb("snapshot").$type<QuizAttemptSnapshot>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Quiz Answers in public schema.
 * Records submitted answers per attempt and question.
 * Server evaluates correctness on submission or final completion.
 */
export const quizAnswers = pgTable(
  "quiz_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => quizAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => quizQuestions.id, { onDelete: "cascade" }),
    selectedOptionId: uuid("selected_option_id")
      .references(() => quizOptions.id, { onDelete: "set null" }),
    /** Original choice ID remains available after an author replaces option rows. */
    selectedOptionSnapshotId: uuid("selected_option_snapshot_id"),
    isCorrect: boolean("is_correct").notNull().default(false),
    pointsAwarded: integer("points_awarded").notNull().default(0),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("quiz_answers_attempt_question_idx").on(table.attemptId, table.questionId),
    index("quiz_answers_attempt_idx").on(table.attemptId),
  ]
);

export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type NewQuizAttempt = typeof quizAttempts.$inferInsert;
export type QuizAnswer = typeof quizAnswers.$inferSelect;
export type NewQuizAnswer = typeof quizAnswers.$inferInsert;

/**
 * User Achievements in public schema.
 * Stores unlocked badges/achievements for users based on server-evaluated milestones.
 */
export const userAchievements = pgTable(
  "user_achievements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    achievementKey: varchar("achievement_key", { length: 100 }).notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_achievements_user_key_idx").on(table.userId, table.achievementKey),
    index("user_achievements_user_idx").on(table.userId),
  ]
);

export type UserAchievement = typeof userAchievements.$inferSelect;
export type NewUserAchievement = typeof userAchievements.$inferInsert;



