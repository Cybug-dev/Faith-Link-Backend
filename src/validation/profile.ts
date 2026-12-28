import { z } from "zod";

const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

export const updateProfileSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(100).optional(),
  bio: nullableText(2000),
  avatarUrl: z.union([z.url().max(1000), z.literal(""), z.null()]).optional(),
  phoneNumber: z.union([
    z.string().trim().max(25).regex(/^\+?[0-9][0-9 ()-]*$/, "Invalid phone number"),
    z.literal(""),
    z.null(),
  ]).optional(),
});
