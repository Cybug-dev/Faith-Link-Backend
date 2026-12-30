import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseEnv } from "node:util";
import pg from "pg";

const TARGET = Object.freeze({
  branch: "br-still-poetry-b471dgdx",
  endpoint: "ep-sparkling-lab-b4kyicwm",
  host: "ep-sparkling-lab-b4kyicwm.c-6.us-east-2.aws.neon.tech",
  database: "faithlink_test",
});
const envFile = resolve(".env.test.local");
const required = ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "NEON_BRANCH", "FAITHLINK_TEST_DATABASE", "FAITHLINK_TEST_BRANCH_ID", "FAITHLINK_TEST_ENDPOINT_ID", "FAITHLINK_TEST_ENABLED"];

/** Load only the explicit test file and reject any target that differs from Neon metadata. */
export function readTestEnvironment() {
  return validateTestEnvironment(parseEnv(readFileSync(envFile, "utf8")));
}

/** Pure target validation keeps unsafe URLs away from the connection attempt. */
export function validateTestEnvironment(parsed) {
  if (required.some((key) => !parsed[key])) throw new Error("Test environment is incomplete");
  if (parsed.FAITHLINK_TEST_ENABLED !== "true" || parsed.FAITHLINK_TEST_DATABASE !== TARGET.database || parsed.FAITHLINK_TEST_BRANCH_ID !== TARGET.branch || parsed.FAITHLINK_TEST_ENDPOINT_ID !== TARGET.endpoint || parsed.NEON_BRANCH !== TARGET.branch) {
    throw new Error("Test branch identity does not match the approved target");
  }
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    const url = new URL(parsed[key]);
    const allowedHost = key === "DATABASE_URL" ? [TARGET.host, TARGET.host.replace(".", "-pooler.")] : [TARGET.host];
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !allowedHost.includes(url.hostname) || decodeURIComponent(url.pathname) !== `/${TARGET.database}` || !url.username || !url.password) {
      throw new Error(`${key} does not identify the approved test database and endpoint`);
    }
  }
  return parsed;
}

/** Verify the connected database before a child process may mutate it. */
async function verifyConnection(connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    const { rows } = await client.query("SELECT current_database() AS database, current_user AS role");
    if (rows[0]?.database !== TARGET.database || rows[0]?.role !== "neondb_owner") throw new Error("Connected database identity mismatch");
  } finally {
    await client.end().catch(() => {});
  }
}

export async function verifyTestDatabase() {
  const testEnv = readTestEnvironment();
  await verifyConnection(testEnv.DATABASE_URL);
  await verifyConnection(testEnv.DATABASE_URL_UNPOOLED);
  return testEnv;
}

async function verifySchema(connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    const { rows } = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    const found = new Set(rows.map((row) => row.table_name));
    const requiredTables = ["profiles", "churches", "church_members", "church_primary_transfers", "lessons", "lesson_revisions", "lesson_reading_progress", "lesson_completions", "quizzes", "quiz_questions", "quiz_options", "quiz_attempts", "quiz_attempt_snapshots", "quiz_answers", "user_achievements"];
    if (requiredTables.some((table) => !found.has(table))) throw new Error("Test database schema is incomplete");
    const { rows: constraints } = await client.query("SELECT conname FROM pg_constraint WHERE conname IN ('church_members_role_valid', 'church_members_status_valid', 'church_members_primary_is_admin')");
    if (constraints.length !== 3) throw new Error("Test membership constraints are incomplete");
    const requiredIndexes = ["churches_slug_idx", "church_members_church_user_idx", "church_members_one_primary_idx", "church_primary_transfers_one_pending_idx", "quiz_attempts_one_in_progress_idx", "lesson_revisions_one_draft_idx", "lesson_reading_progress_revision_user_idx", "lesson_completions_revision_user_idx"];
    const { rows: indexes } = await client.query("SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY($1)", [requiredIndexes]);
    if (indexes.length !== requiredIndexes.length) throw new Error("Test tenant and primary-admin indexes are incomplete");
    const requiredForeignKeys = ["church_members_church_id_churches_id_fk", "church_members_user_id_profiles_user_id_fk", "church_primary_transfers_church_id_churches_id_fk"];
    const { rows: foreignKeys } = await client.query("SELECT conname FROM pg_constraint WHERE contype = 'f' AND conname = ANY($1)", [requiredForeignKeys]);
    if (foreignKeys.length !== requiredForeignKeys.length) throw new Error("Test membership relationships are incomplete");
    const { rows: snapshotColumns } = await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quiz_answers' AND column_name = 'selected_option_snapshot_id'");
    if (snapshotColumns.length !== 1) throw new Error("Test answer snapshot column is missing");
    const { rows: lessonColumns } = await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'lesson_revisions' AND column_name = ANY($1)", [["category", "series", "topic", "cover_image_url"]]);
    if (lessonColumns.length !== 4) throw new Error("Test lesson revision metadata is incomplete");
  } finally {
    await client.end().catch(() => {});
  }
}

async function main() {
  const mode = process.argv[2] ?? "check";
  if (!["check", "generate", "migrate", "church", "quiz", "learning", "publishing", "integration"].includes(mode) || process.argv.length > 3) throw new Error("Unknown guarded test command");
  const testEnv = await verifyTestDatabase();
  if (mode !== "check") {
    if (["church", "quiz", "learning", "publishing", "integration"].includes(mode)) await verifySchema(testEnv.DATABASE_URL);
    const needsStorage = mode === "publishing" || mode === "integration";
    const storageEnv = needsStorage ? parseEnv(readFileSync(resolve(".env.local"), "utf8")) : {};
    if (needsStorage && (!storageEnv.AWS_ACCESS_KEY_ID || !storageEnv.AWS_SECRET_ACCESS_KEY ||
      storageEnv.AWS_REGION !== "us-east-2" ||
      new URL(storageEnv.AWS_ENDPOINT_URL_S3 || "invalid:").hostname !== `${TARGET.branch}.storage.c-6.us-east-2.aws.neon.tech`)) {
      throw new Error("Publishing storage credentials must target the approved development branch");
    }
    const commands = mode === "generate" || mode === "migrate"
      ? [["node_modules/drizzle-kit/bin.cjs", mode, "--config", "drizzle.test.config.ts"]]
      : (mode === "integration" ? ["church", "quiz", "learning", "publishing"] : [mode]).map((suite) => ["--import", "tsx", `test/${suite === "church" ? "church-integration" : suite === "quiz" ? "quiz-security-integration" : suite === "publishing" ? "church-publishing-integration" : "learning-integration"}.test.ts`]);
    for (const args of commands) {
      const child = spawnSync(process.execPath, args, {
        env: { ...process.env, ...testEnv, ...Object.fromEntries(["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_ENDPOINT_URL_S3", "AWS_REGION"]
          .filter((key) => storageEnv[key]).map((key) => [key, storageEnv[key]])), FAITHLINK_TEST_ENV_LOADED: "true" },
        stdio: "inherit",
      });
      if (child.error) throw child.error;
      process.exitCode = child.status ?? 1;
      if (process.exitCode !== 0) break;
    }
    if (mode === "migrate" && process.exitCode === 0) await verifySchema(testEnv.DATABASE_URL);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`Guarded test setup stopped: ${error.message}`);
    process.exitCode = 1;
  });
}
