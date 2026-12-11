import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import { parseJsonBody } from "../middleware/validate.js";
import { VerifyAgeBodySchema } from "../schemas/verify-age.schema.js";
import type { AuthFailureReason, AuthService } from "../services/auth-service.js";

function toAuthAppError(reason: AuthFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "DATE_OF_BIRTH_IMMUTABLE":
      return appError(
        409,
        "DATE_OF_BIRTH_IMMUTABLE",
        "Ngày sinh đã được xác minh và không thể thay đổi.",
      );
    case "INVALID_BIRTH_DATE":
      return appError(400, "INVALID_BIRTH_DATE", "Ngày sinh không hợp lệ hoặc nằm ở tương lai.");
    case "UNDERAGE":
      return appError(403, "UNDERAGE", "Bạn phải đủ 18 tuổi trở lên để sử dụng Hermes.");
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled auth failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createAuthRoutes(authService: AuthService): AppRouter {
  const router = appFactory.createApp();

  router.get("/session", async (c) => {
    const result = await authService.getSession(getAuth(c));

    if (!result.ok) {
      throw toAuthAppError(result.reason);
    }

    return c.json({
      user: result.user,
      needsAgeVerification: result.needsAgeVerification,
    });
  });

  router.post("/verify-age", async (c) => {
    const body = await parseJsonBody(c, VerifyAgeBodySchema);
    const result = await authService.verifyAge(getAuth(c), body);

    if (!result.ok) {
      throw toAuthAppError(result.reason);
    }

    return c.json({
      user: result.user,
      needsAgeVerification: result.needsAgeVerification,
    });
  });

  return router;
}
