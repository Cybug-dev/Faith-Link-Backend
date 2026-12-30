-- Production release: reviewed quiz snapshots and versioned lessons. Apply atomically.
-- Existing production migration journal is incomplete; do not replay historical migrations.
CREATE TABLE "quiz_attempt_snapshots" (
	"attempt_id" uuid PRIMARY KEY NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quiz_answers" ADD COLUMN "selected_option_snapshot_id" uuid;--> statement-breakpoint
UPDATE "quiz_answers" SET "selected_option_snapshot_id" = "selected_option_id" WHERE "selected_option_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "quiz_attempt_snapshots" ADD CONSTRAINT "quiz_attempt_snapshots_attempt_id_quiz_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."quiz_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "quiz_attempts_one_in_progress_idx" ON "quiz_attempts" USING btree ("quiz_id","user_id") WHERE "quiz_attempts"."status" = 'in_progress';

--> statement-breakpoint
CREATE TABLE "lesson_reading_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"revision_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"section_id" uuid,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lesson_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"status" varchar(20) NOT NULL,
	"title" varchar(255) NOT NULL,
	"summary" text,
	"sections" jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_revisions_status_valid" CHECK ("lesson_revisions"."status" IN ('draft', 'published'))
);
--> statement-breakpoint
DROP INDEX "lesson_completions_lesson_user_idx";--> statement-breakpoint
ALTER TABLE "lesson_completions" ALTER COLUMN "church_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ALTER COLUMN "church_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lesson_completions" ADD COLUMN "revision_id" uuid;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "category" varchar(100);--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "series" varchar(100);--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "topic" varchar(100);--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "cover_image_url" text;--> statement-breakpoint
ALTER TABLE "lesson_reading_progress" ADD CONSTRAINT "lesson_reading_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_reading_progress" ADD CONSTRAINT "lesson_reading_progress_revision_id_lesson_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."lesson_revisions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_reading_progress" ADD CONSTRAINT "lesson_reading_progress_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD CONSTRAINT "lesson_revisions_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_reading_progress_revision_user_idx" ON "lesson_reading_progress" USING btree ("revision_id","user_id");--> statement-breakpoint
CREATE INDEX "lesson_reading_progress_user_idx" ON "lesson_reading_progress" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_revisions_lesson_number_idx" ON "lesson_revisions" USING btree ("lesson_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_revisions_one_draft_idx" ON "lesson_revisions" USING btree ("lesson_id") WHERE "lesson_revisions"."status" = 'draft';--> statement-breakpoint
ALTER TABLE "lesson_completions" ADD CONSTRAINT "lesson_completions_revision_id_lesson_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."lesson_revisions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_completions_legacy_lesson_user_idx" ON "lesson_completions" USING btree ("lesson_id","user_id") WHERE "lesson_completions"."revision_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_completions_revision_user_idx" ON "lesson_completions" USING btree ("revision_id","user_id") WHERE "lesson_completions"."revision_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "lessons_global_slug_idx" ON "lessons" USING btree ("slug") WHERE "lessons"."church_id" IS NULL;
--> statement-breakpoint
-- The current lesson body is the only recoverable version. Older completions stay unversioned.
INSERT INTO "lesson_revisions" ("lesson_id", "number", "status", "title", "summary", "sections", "published_at", "created_at")
SELECT "id", 1, CASE WHEN "status" = 'published' THEN 'published' ELSE 'draft' END,
  "title", "summary",
  jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'title', "title", 'body', "content", 'scriptureReferences', '[]'::jsonb, 'orderIndex', 0)),
  CASE WHEN "status" = 'published' THEN "updated_at" ELSE NULL END, "created_at"
FROM "lessons";

--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "category" varchar(100);--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "series" varchar(100);--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "topic" varchar(100);--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "cover_image_url" text;
--> statement-breakpoint
UPDATE "lesson_revisions" AS r SET "category" = l."category", "series" = l."series",
  "topic" = l."topic", "cover_image_url" = l."cover_image_url"
FROM "lessons" AS l WHERE r."lesson_id" = l."id";
