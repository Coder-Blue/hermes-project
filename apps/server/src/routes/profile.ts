import { Hono } from "hono";
import * as v from "valibot";
import {
  DATE_MATCHABLE_FIELDS,
  GENDERS,
  SMOKING_HABITS,
  SMOKING_PREFERENCES,
  isValidAgeRange,
} from "../domain/profile.js";
import type { AppEnv } from "../lib/app-env.js";
import { AppError } from "../lib/app-error.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { ProfileFailureReason, ProfileService } from "../services/profile-service.js";

const BioSchema = v.pipe(
  v.string("Giới thiệu bản thân phải là chuỗi."),
  v.trim(),
  v.maxLength(300, "Giới thiệu bản thân tối đa 300 ký tự."),
);

const AvatarUrlSchema = v.pipe(
  v.string("Đường dẫn ảnh đại diện phải là chuỗi."),
  v.trim(),
  v.maxLength(500, "Đường dẫn ảnh đại diện tối đa 500 ký tự."),
  v.check(
    (value) => value === "" || /^https?:\/\/.+/.test(value),
    "Đường dẫn ảnh đại diện phải bắt đầu bằng http:// hoặc https://.",
  ),
);

const TagSchema = v.pipe(
  v.string("Giá trị phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Giá trị không được để trống."),
  v.maxLength(40, "Giá trị tối đa 40 ký tự."),
);

const AgeRangeSchema = v.pipe(
  v.strictObject({
    min: v.pipe(
      v.number("Tuổi tối thiểu phải là số."),
      v.integer("Tuổi tối thiểu phải là số nguyên."),
    ),
    max: v.pipe(v.number("Tuổi tối đa phải là số."), v.integer("Tuổi tối đa phải là số nguyên.")),
  }),
  v.check(
    isValidAgeRange,
    "Khoảng tuổi mong muốn phải từ 18 đến 100 và tuổi tối thiểu không lớn hơn tuổi tối đa.",
  ),
);

const DatePreferencesPatchSchema = v.strictObject({
  ageRange: v.optional(v.nullable(AgeRangeSchema)),
  genders: v.optional(v.pipe(v.array(v.picklist(GENDERS)), v.maxLength(4))),
  languages: v.optional(v.pipe(v.array(TagSchema), v.maxLength(10))),
  interests: v.optional(v.pipe(v.array(TagSchema), v.maxLength(20))),
  smoking: v.optional(v.nullable(v.picklist(SMOKING_PREFERENCES))),
});

const DateModePatchSchema = v.strictObject({
  enabled: v.optional(v.boolean()),
  matchableFields: v.optional(v.pipe(v.array(v.picklist(DATE_MATCHABLE_FIELDS)), v.maxLength(5))),
  preferences: v.optional(DatePreferencesPatchSchema),
});

export const PatchProfileBodySchema = v.strictObject({
  bio: v.optional(v.nullable(BioSchema)),
  avatarUrl: v.optional(v.nullable(AvatarUrlSchema)),
  gender: v.optional(v.nullable(v.picklist(GENDERS))),
  languages: v.optional(v.pipe(v.array(TagSchema), v.maxLength(10))),
  interests: v.optional(v.pipe(v.array(TagSchema), v.maxLength(20))),
  smoking: v.optional(v.nullable(v.picklist(SMOKING_HABITS))),
  dateMode: v.optional(DateModePatchSchema),
});

function toProfileAppError(reason: ProfileFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return new AppError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return new AppError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi truy cập hồ sơ.",
      );
    case "INVALID_AGE_RANGE":
      return new AppError(
        400,
        "INVALID_AGE_RANGE",
        "Khoảng tuổi mong muốn phải từ 18 đến 100 và tuổi tối thiểu không lớn hơn tuổi tối đa.",
      );
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled profile failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createProfileRoutes(profileService: ProfileService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.get("/", async (c) => {
    const result = await profileService.getProfile(c.get("auth"));

    if (!result.ok) {
      throw toProfileAppError(result.reason);
    }

    return c.json({ profile: result.profile });
  });

  router.patch("/", async (c) => {
    const body = await parseJsonBody(c, PatchProfileBodySchema);
    const result = await profileService.updateProfile(c.get("auth"), body);

    if (!result.ok) {
      throw toProfileAppError(result.reason);
    }

    return c.json({ profile: result.profile });
  });

  return router;
}
