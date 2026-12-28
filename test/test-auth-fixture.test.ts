import assert from "node:assert/strict";
import { test } from "node:test";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { startTestAuth } from "./helpers/test-auth.js";

test("synthetic JWT verifies against the local JWKS and rejects a different issuer", async () => {
  const auth = await startTestAuth();
  try {
    const token = await auth.token("fixture-user");
    const issuer = process.env.NEON_AUTH_BASE_URL!;
    const keySet = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL!));
    const { payload } = await jwtVerify(token, keySet, { issuer });
    assert.equal(payload.sub, "fixture-user");
    assert.equal(payload.emailVerified, true);
    await assert.rejects(jwtVerify(token, keySet, { issuer: "https://wrong.example" }));
  } finally {
    await auth.close();
  }
});
