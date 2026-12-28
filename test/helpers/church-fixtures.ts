import { randomUUID } from "node:crypto";
import { inArray, or } from "drizzle-orm";
import { db, pool } from "../../src/db/index.js";
import { profiles, churches, churchMembers } from "../../src/db/schema.js";
import { verifyTestDatabase } from "../../scripts/test-env.mjs";

/** Run-scoped records only; cleanup never selects by church-wide or global predicates. */
export function churchFixtures() {
  const runId = randomUUID();
  const userIds: string[] = [];
  const churchIds: string[] = [];
  const churchSlugs = new Set<string>();
  const user = async (label: string) => {
    const userId = `test-${runId}-${label}`;
    await db.insert(profiles).values({ userId, displayName: label });
    userIds.push(userId);
    return userId;
  };
  const church = async (label: string, primaryUserId: string) => {
    const slug = `test-${runId}-${label}`;
    churchSlugs.add(slug);
    const [created] = await db.insert(churches).values({ name: label, slug }).returning();
    churchIds.push(created.id);
    await db.insert(churchMembers).values({ churchId: created.id, userId: primaryUserId, role: "admin", isPrimaryAdmin: true });
    return created;
  };
  const member = async (churchId: string, userId: string, role = "member") => {
    const [created] = await db.insert(churchMembers).values({ churchId, userId, role }).returning();
    return created;
  };
  const trackChurch = (id: string) => churchIds.push(id);
  const trackSlug = (slug: string) => {
    if (!slug.startsWith(`test-${runId}-`)) throw new Error("Only this test run's church slugs may be tracked");
    churchSlugs.add(slug);
  };
  const cleanup = async () => {
    try {
      await verifyTestDatabase();
      const owned = [
        ...(churchIds.length ? [inArray(churches.id, churchIds)] : []),
        ...(churchSlugs.size ? [inArray(churches.slug, [...churchSlugs])] : []),
      ];
      if (owned.length) await db.delete(churches).where(or(...owned));
      if (userIds.length) await db.delete(profiles).where(inArray(profiles.userId, userIds));
    } finally {
      await pool.end();
    }
  };
  return { runId, user, church, member, trackChurch, trackSlug, cleanup };
}
