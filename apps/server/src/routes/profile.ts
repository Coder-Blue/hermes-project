import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { ProfileService } from "../services/profile-service.js";

const GenderSchema = v.picklist(["male", "female", "non_binary", "prefer_not_to_say"]);

const SmokingSchema = v.picklist(["non_smoker", "occasional", "smoker", "prefer_not_to_say"]);

const MatchableFieldSchema = v.picklist(["interests", "gender", "languages", "smoking_preference"]);

const TagSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(32));

const DatePreferencesPatchSchema = v.object({
  preferredGenders: v.optional(v.pipe(v.array(GenderSchema), v.maxLength(4))),
  minAge: v.optional(v.pipe(v.number(), v.integer(), v.minValue(18), v.maxValue(99))),
  maxAge: v.optional(v.pipe(v.number(), v.integer(), v.minValue(18), v.maxValue(99))),
  preferredLanguages: v.optional(v.pipe(v.array(TagSchema), v.maxLength(10))),
  allowSmoker: v.optional(v.boolean()),
});

const UpdateProfileSchema = v.object({
  displayName: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, "Tên hiển thị không được để trống."),
      v.maxLength(50, "Tên hiển thị tối đa 50 ký tự."),
    ),
  ),
  bio: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(300, "Giới thiệu tối đa 300 ký tự."))),
  languages: v.optional(v.pipe(v.array(TagSchema), v.maxLength(10))),
  interests: v.optional(v.pipe(v.array(TagSchema), v.maxLength(15))),
  gender: v.optional(GenderSchema),
  smokingPreference: v.optional(SmokingSchema),
  dateModeEnabled: v.optional(v.boolean()),
  matchableFields: v.optional(v.pipe(v.array(MatchableFieldSchema), v.maxLength(4))),
  datePreferences: v.optional(DatePreferencesPatchSchema),
});

/**
 * Creates the `/profile` route module.
 */
export function createProfileRoutes(
  profileService: ProfileService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.get("/", async (c) => {
    const principal = c.get("auth");
    const profile = await profileService.getOwnProfile(principal.uid);

    return c.json({ profile });
  });

  router.patch("/", async (c) => {
    const principal = c.get("auth");
    const body = await parseJsonBody(c, UpdateProfileSchema);

    const profile = await profileService.updateOwnProfile(principal.uid, body);

    return c.json({ profile });
  });

  return router;
}
