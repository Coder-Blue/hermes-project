import { Hono } from "hono";
import * as v from "valibot";
import type { AppEnv } from "../lib/app-env.js";
import { AppError } from "../lib/app-error.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { SparkFailureReason, SparkService } from "../services/spark-service.js";

const JoinQueueBodySchema = v.strictObject({
  dateMode: v.optional(v.boolean("Chế độ hẹn hò phải là giá trị đúng hoặc sai.")),
});

const SessionIdSchema = v.pipe(
  v.string("Mã phiên kết nối phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã phiên kết nối không được để trống."),
  v.maxLength(128, "Mã phiên kết nối quá dài."),
);

function toSparkAppError(reason: SparkFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return new AppError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return new AppError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi tham gia ghép cặp.",
      );
    case "SPARK_ALREADY_ACTIVE":
      return new AppError(409, "SPARK_ALREADY_ACTIVE", "Bạn đang trong một cuộc trò chuyện khác.");
    case "ALREADY_IN_QUEUE":
      return new AppError(409, "ALREADY_IN_QUEUE", "Bạn đã ở trong hàng đợi ghép cặp.");
    case "QUEUE_COOLDOWN_ACTIVE":
      return new AppError(
        429,
        "QUEUE_COOLDOWN_ACTIVE",
        "Bạn vừa rời hàng đợi liên tiếp quá nhanh, vui lòng thử lại sau ít giây.",
      );
    case "DATE_MODE_DISABLED":
      return new AppError(
        400,
        "DATE_MODE_DISABLED",
        "Bạn cần bật chế độ hẹn hò trong hồ sơ trước khi tham gia hàng đợi này.",
      );
    case "SPARK_NOT_FOUND":
      return new AppError(404, "SPARK_NOT_FOUND", "Không tìm thấy phiên ghép cặp.");
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled spark failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createSparkRoutes(sparkService: SparkService): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.post("/queue", async (c) => {
    const body = await parseJsonBody(c, JoinQueueBodySchema);
    const result = await sparkService.joinQueue(c.get("auth"), body);

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json(result.outcome);
  });

  router.delete("/queue", async (c) => {
    const result = await sparkService.leaveQueue(c.get("auth"));

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({ left: result.left });
  });

  router.get("/session", async (c) => {
    const result = await sparkService.getStatus(c.get("auth"));

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({
      activeSession: result.activeSession,
      queueEntry: result.queueEntry,
      cooldownUntil: result.cooldownUntil,
    });
  });

  router.post("/sessions/:sessionId/skip", async (c) => {
    const parsedId = v.safeParse(SessionIdSchema, c.req.param("sessionId"));

    if (!parsedId.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Mã phiên kết nối không hợp lệ.");
    }

    const result = await sparkService.skipSession(c.get("auth"), parsedId.output);

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({ session: result.session });
  });

  return router;
}
