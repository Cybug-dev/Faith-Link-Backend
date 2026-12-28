import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
function readTestEnvironment() {
  const parsed = parseEnv(readFileSync(envFile, "utf8"));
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

async function main() {
  if (process.argv.length !== 2) throw new Error("Unknown guarded test command");
  const testEnv = readTestEnvironment();
  await verifyConnection(testEnv.DATABASE_URL);
  await verifyConnection(testEnv.DATABASE_URL_UNPOOLED);
}

main().catch((error) => {
  console.error(`Guarded test setup stopped: ${error.message}`);
  process.exitCode = 1;
});
