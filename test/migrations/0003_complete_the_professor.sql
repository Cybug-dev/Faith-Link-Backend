ALTER TABLE "lesson_revisions" ADD COLUMN "category" varchar(100);--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "series" varchar(100);--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "topic" varchar(100);--> statement-breakpoint
ALTER TABLE "lesson_revisions" ADD COLUMN "cover_image_url" text;
--> statement-breakpoint
UPDATE "lesson_revisions" AS r SET "category" = l."category", "series" = l."series",
  "topic" = l."topic", "cover_image_url" = l."cover_image_url"
FROM "lessons" AS l WHERE r."lesson_id" = l."id";
