import { defineConfig } from "drizzle-kit";
import { readTestEnvironment } from "./scripts/test-env.mjs";

if (process.env.FAITHLINK_TEST_ENV_LOADED !== "true") {
  throw new Error("Test migrations must run through npm run db:migrate:test");
}
const testEnv = readTestEnvironment();

/** Test-only baseline generated from the current schema; production migration history stays untouched. */
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./test/migrations",
  dialect: "postgresql",
  dbCredentials: { url: testEnv.DATABASE_URL_UNPOOLED },
});
