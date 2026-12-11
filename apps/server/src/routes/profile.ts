import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import { parseJsonBody } from "../middleware/validate.js";
import { PatchProfileBodySchema } from "../schemas/profile.schema.js";
import type { ProfileFailureReason, ProfileService } from "../services/profile-service.js";

function toProfileAppError(reason: ProfileFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return appError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi truy cập hồ sơ.",
      );
    case "INVALID_AGE_RANGE":
      return appError(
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

export function createProfileRoutes(profileService: ProfileService): AppRouter {
  const router = appFactory.createApp();

  router.get("/", async (c) => {
    const result = await profileService.getProfile(getAuth(c));

    if (!result.ok) {
      throw toProfileAppError(result.reason);
    }

    return c.json({ profile: result.profile });
  });

  router.patch("/", async (c) => {
    const body = await parseJsonBody(c, PatchProfileBodySchema);
    const result = await profileService.updateProfile(getAuth(c), body);

    if (!result.ok) {
      throw toProfileAppError(result.reason);
    }

    return c.json({ profile: result.profile });
  });

  return router;
}
