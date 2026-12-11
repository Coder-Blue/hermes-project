import { Hono } from "hono";
import * as v from "valibot";
import { isValidCalendarDate } from "../domain/user.js";
import type { AppEnv } from "../lib/app-env.js";
import { AppError } from "../lib/app-error.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { AuthFailureReason, AuthService } from "../services/auth-service.js";

export const DateOfBirthSchema = v.pipe(
  v.string("Ngày sinh phải là chuỗi."),
  v.trim(),
  v.regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sinh phải có định dạng YYYY-MM-DD."),
  v.check(isValidCalendarDate, "Ngày sinh không tồn tại trên lịch."),
);

// Control and bidirectional override characters can corrupt logs, names, and UI.
function hasUnsafeDisplayCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint === undefined) {
      continue;
    }

    const isControl = codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f);
    const isLoneSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;

    const isBidirectionalOverride =
      (codePoint >= 0x202a && codePoint <= 0x202e) || (codePoint >= 0x2066 && codePoint <= 0x2069);

    if (isControl || isLoneSurrogate || isBidirectionalOverride) {
      return true;
    }
  }

  return false;
}

export const DisplayNameSchema = v.pipe(
  v.string("Tên hiển thị phải là chuỗi."),
  v.trim(),
  v.minLength(2, "Tên hiển thị tối thiểu 2 ký tự."),
  v.maxLength(50, "Tên hiển thị tối đa 50 ký tự."),
  v.check(
    (value) => !hasUnsafeDisplayCharacter(value),
    "Tên hiển thị không được chứa ký tự điều khiển.",
  ),
);

const VerifyAgeBodySchema = v.strictObject({
  birthDate: DateOfBirthSchema,
  displayName: DisplayNameSchema,
});

function toAuthAppError(reason: AuthFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return new AppError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "DATE_OF_BIRTH_IMMUTABLE":
      return new AppError(
        409,
        "DATE_OF_BIRTH_IMMUTABLE",
        "Ngày sinh đã được xác minh và không thể thay đổi.",
      );
    case "INVALID_BIRTH_DATE":
      return new AppError(
        400,
        "INVALID_BIRTH_DATE",
        "Ngày sinh không hợp lệ hoặc nằm ở tương lai.",
      );
    case "UNDERAGE":
      return new AppError(403, "UNDERAGE", "Bạn phải đủ 18 tuổi trở lên để sử dụng Hermes.");
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled auth failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createAuthRoutes(authService: AuthService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.get("/session", async (c) => {
    const result = await authService.getSession(c.get("auth"));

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
    const result = await authService.verifyAge(c.get("auth"), body);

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
