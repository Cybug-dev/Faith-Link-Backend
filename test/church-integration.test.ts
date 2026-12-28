import assert from "node:assert/strict";
import { test } from "node:test";
import type { Hono } from "hono";
import { and, eq, sql } from "drizzle-orm";
import { verifyTestDatabase } from "../scripts/test-env.mjs";
import { startTestAuth } from "./helpers/test-auth.js";
import { churchFixtures } from "./helpers/church-fixtures.js";
import { db } from "../src/db/index.js";
import { churches, churchMembers } from "../src/db/schema.js";

test("authenticated church routes preserve tenant permissions and transactions", async () => {
  if (process.env.FAITHLINK_TEST_ENV_LOADED !== "true") throw new Error("Run through npm run test:integration");
  await verifyTestDatabase();
  // tsx exposes the Hono default at runtime; NodeNext types the dynamic import as a module namespace.
  const app = (await import("../src/index.js")).default as unknown as Hono;
  const auth = await startTestAuth();
  const fixtures = churchFixtures();
  let rollbackConstraint: string | null = null;
  const token = async (userId: string) => `Bearer ${await auth.token(userId)}`;
  const request = async (method: string, path: string, userId: string, body?: unknown) => app.request(path, {
    method,
    headers: { authorization: await token(userId), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  try {
    const [adminA, adminB, memberB, memberA, joiner, limitUser, rollbackUser] = await Promise.all(
      ["admin-a", "admin-b", "member-b", "member-a", "joiner", "limit", "rollback"].map(fixtures.user)
    );
    const churchA = await fixtures.church("Church A", adminA);
    const churchB = await fixtures.church("Church B", adminB);
    const bMembership = await fixtures.member(churchB.id, memberB);
    const aMembership = await fixtures.member(churchA.id, memberA);
    await fixtures.member(churchB.id, adminA);

    assert.equal((await request("PATCH", `/api/churches/${churchA.id}`, adminA, { description: "Approved" })).status, 200);
    assert.equal((await request("GET", `/api/churches/${churchB.id}/members`, adminA)).status, 200);
    assert.equal((await request("PATCH", `/api/churches/${churchB.id}`, adminA, { description: "Forbidden" })).status, 403);
    assert.equal((await request("DELETE", `/api/churches/${churchB.id}/members/${bMembership.id}`, adminA)).status, 403);
    assert.equal((await request("PATCH", `/api/churches/${churchB.id}/members/${bMembership.id}/role`, adminA, { role: "admin" })).status, 403);
    assert.equal((await request("PATCH", `/api/churches/${churchA.id}/members/${bMembership.id}/role`, adminA, { role: "leader" })).status, 404);
    assert.equal((await request("DELETE", `/api/churches/${churchA.id}/members/${bMembership.id}`, adminA)).status, 404);
    assert.equal((await request("PATCH", `/api/churches/${churchB.id}/members/${aMembership.id}/role`, adminB, { role: "admin" })).status, 404);
    assert.equal((await request("PATCH", `/api/churches/${churchA.id}/members/${aMembership.id}/role`, adminA, { role: "leader" })).status, 200);
    assert.equal((await request("PATCH", `/api/churches/${churchA.id}/members/${aMembership.id}/role`, memberA, { role: "admin" })).status, 403);
    assert.equal((await request("PATCH", `/api/churches/${churchA.id}/members/${aMembership.id}/role`, adminA, { role: "admin", isPrimaryAdmin: true })).status, 400);
    assert.equal((await request("DELETE", `/api/churches/${churchA.id}/members/${aMembership.id}`, adminA)).status, 200);
    assert.equal((await request("DELETE", `/api/churches/${churchA.id}/members/${bMembership.id}`, adminA)).status, 404);

    const joinPath = `/api/churches/${churchA.id}/join`;
    assert.equal((await request("POST", joinPath, joiner)).status, 201);
    assert.equal((await request("POST", joinPath, joiner)).status, 409);
    assert.equal((await request("POST", `/api/churches/${churchA.id}/leave`, joiner)).status, 200);
    assert.equal((await request("POST", joinPath, joiner)).status, 200);
    const concurrentUser = await fixtures.user("concurrent");
    const concurrent = await Promise.all([request("POST", joinPath, concurrentUser), request("POST", joinPath, concurrentUser)]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
    const concurrentRows = await db.select().from(churchMembers).where(and(eq(churchMembers.churchId, churchA.id), eq(churchMembers.userId, concurrentUser)));
    assert.equal(concurrentRows.length, 1);

    const create = async (slug: string, actor: string) => {
      fixtures.trackSlug(slug);
      return request("POST", "/api/churches", actor, { name: slug, slug });
    };
    const first = await create(`test-${fixtures.runId}-first`, limitUser);
    assert.equal(first.status, 201);
    const firstBody = await first.json();
    fixtures.trackChurch(firstBody.church.id);
    assert.equal(firstBody.membership.role, "admin");
    assert.equal(firstBody.membership.isPrimaryAdmin, true);
    assert.equal((await create(`test-${fixtures.runId}-first`, limitUser)).status, 409);
    for (const suffix of ["second", "third"]) {
      const response = await create(`test-${fixtures.runId}-${suffix}`, limitUser);
      assert.equal(response.status, 201);
      fixtures.trackChurch((await response.json()).church.id);
    }
    assert.equal((await create(`test-${fixtures.runId}-fourth`, limitUser)).status, 409);

    assert.equal((await request("POST", `/api/churches/${churchA.id}/primary-transfer`, joiner, { membershipId: aMembership.id })).status, 403);
    assert.equal((await request("POST", `/api/churches/${churchA.id}/primary-transfer`, adminA, { membershipId: bMembership.id })).status, 404);
    const [joinerMembership] = await db.select().from(churchMembers).where(and(eq(churchMembers.churchId, churchA.id), eq(churchMembers.userId, joiner)));
    assert.equal((await request("POST", `/api/churches/${churchA.id}/primary-transfer`, adminA, { membershipId: joinerMembership.id })).status, 201);
    assert.equal((await request("POST", `/api/churches/${churchA.id}/primary-transfer/accept`, joiner)).status, 200);
    const members = await db.select().from(churchMembers).where(eq(churchMembers.churchId, churchA.id));
    assert.equal(members.filter((m) => m.isPrimaryAdmin).length, 1);
    assert.equal(members.find((m) => m.userId === joiner)?.isPrimaryAdmin, true);
    assert.equal(members.find((m) => m.userId === adminA)?.role, "admin");

    // A test-only CHECK causes the membership insert to fail after church insertion.
    // The service transaction must roll back both records.
    const safeId = rollbackUser.replace(/[^a-zA-Z0-9-]/g, "");
    rollbackConstraint = `test_rollback_${fixtures.runId.replaceAll("-", "")}`;
    await verifyTestDatabase();
    await db.execute(sql.raw(`ALTER TABLE church_members ADD CONSTRAINT ${rollbackConstraint} CHECK (user_id <> '${safeId}')`));
    const rollbackSlug = `test-${fixtures.runId}-rollback`;
    const failed = await create(rollbackSlug, rollbackUser);
    assert.equal(failed.status, 500);
    assert.equal((await db.select().from(churches).where(eq(churches.slug, rollbackSlug))).length, 0);
    assert.equal((await db.select().from(churchMembers).where(eq(churchMembers.userId, rollbackUser))).length, 0);
  } finally {
    if (rollbackConstraint) {
      await verifyTestDatabase();
      await db.execute(sql.raw(`ALTER TABLE church_members DROP CONSTRAINT IF EXISTS ${rollbackConstraint}`));
    }
    try {
      await fixtures.cleanup();
    } finally {
      await auth.close();
    }
  }
});
