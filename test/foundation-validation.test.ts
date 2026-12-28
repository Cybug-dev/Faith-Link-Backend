import assert from "node:assert/strict";
import { updateProfileSchema } from "../src/validation/profile.js";
import { createChurchSchema } from "../src/validation/church.js";

assert.equal(createChurchSchema.safeParse({ name: "Grace Church", slug: "grace", role: "admin" }).success, false);
assert.equal(updateProfileSchema.safeParse({ role: "admin" }).success, false);
assert.equal(updateProfileSchema.safeParse({ churchId: "arbitrary" }).success, false);
assert.equal(updateProfileSchema.safeParse({ bio: 42 }).success, false);
assert.equal(updateProfileSchema.safeParse({ avatarUrl: "not-a-url" }).success, false);
assert.equal(updateProfileSchema.safeParse({ phoneNumber: "call me" }).success, false);
assert.equal(updateProfileSchema.safeParse({ displayName: "A".repeat(101) }).success, false);
assert.equal(updateProfileSchema.safeParse({ displayName: "Ada", bio: null, avatarUrl: null, phoneNumber: "+234 123 456 7890" }).success, true);
console.log("Foundation validation checks passed");
