ALTER TABLE "lesson_revisions" ADD COLUMN IF NOT EXISTS "author_id" text REFERENCES "profiles"("user_id") ON DELETE SET NULL;
ALTER TABLE "lesson_revisions" ADD COLUMN IF NOT EXISTS "published_by" text REFERENCES "profiles"("user_id") ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS "lesson_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "church_id" uuid NOT NULL REFERENCES "churches"("id") ON DELETE CASCADE,
  "lesson_id" uuid NOT NULL REFERENCES "lessons"("id") ON DELETE CASCADE,
  "revision_id" uuid NOT NULL REFERENCES "lesson_revisions"("id") ON DELETE CASCADE,
  "uploaded_by" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE CASCADE,
  "object_key" text NOT NULL,
  "original_name" varchar(255) NOT NULL,
  "media_type" varchar(100) NOT NULL,
  "byte_size" integer NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "lesson_documents_size_positive" CHECK ("byte_size" > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "lesson_documents_object_key_idx" ON "lesson_documents"("object_key");
CREATE INDEX IF NOT EXISTS "lesson_documents_revision_idx" ON "lesson_documents"("revision_id");
CREATE INDEX IF NOT EXISTS "lesson_documents_church_idx" ON "lesson_documents"("church_id");
