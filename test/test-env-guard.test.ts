import assert from "node:assert/strict";
import { test } from "node:test";
import { validateTestEnvironment } from "../scripts/test-env.mjs";

const valid = {
  DATABASE_URL: "postgresql://neondb_owner:placeholder@ep-sparkling-lab-b4kyicwm-pooler.c-6.us-east-2.aws.neon.tech/faithlink_test",
  DATABASE_URL_UNPOOLED: "postgresql://neondb_owner:placeholder@ep-sparkling-lab-b4kyicwm.c-6.us-east-2.aws.neon.tech/faithlink_test",
  NEON_BRANCH: "br-still-poetry-b471dgdx",
  FAITHLINK_TEST_DATABASE: "faithlink_test",
  FAITHLINK_TEST_BRANCH_ID: "br-still-poetry-b471dgdx",
  FAITHLINK_TEST_ENDPOINT_ID: "ep-sparkling-lab-b4kyicwm",
  FAITHLINK_TEST_ENABLED: "true",
};

test("test target guard rejects production, ordinary development, and mismatched identities", () => {
  assert.deepEqual(validateTestEnvironment(valid), valid);
  for (const changes of [
    { DATABASE_URL: valid.DATABASE_URL.replace("faithlink_test", "neondb") },
    { DATABASE_URL: valid.DATABASE_URL.replace("ep-sparkling-lab-b4kyicwm", "ep-wandering-lake-b4faqyop") },
    { DATABASE_URL_UNPOOLED: valid.DATABASE_URL_UNPOOLED.replace("faithlink_test", "neondb") },
    { FAITHLINK_TEST_BRANCH_ID: "br-soft-butterfly-b482q79w" },
    { FAITHLINK_TEST_ENDPOINT_ID: "ep-wandering-lake-b4faqyop" },
    { FAITHLINK_TEST_ENABLED: "false" },
  ]) assert.throws(() => validateTestEnvironment({ ...valid, ...changes }));
});
