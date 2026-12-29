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
