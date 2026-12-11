import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import { parseJsonBody, parseParams, requireIdempotencyKey } from "../middleware/validate.js";
import {
  JoinQueueBodySchema,
  SparkSessionIdParamsSchema,
  SubmitDecisionBodySchema,
} from "../schemas/spark.schema.js";
import type { SparkFailureReason, SparkService } from "../services/spark-service.js";

function toSparkAppError(reason: SparkFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return appError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi tham gia ghép cặp.",
      );
    case "SPARK_ALREADY_ACTIVE":
      return appError(409, "SPARK_ALREADY_ACTIVE", "Bạn đang trong một cuộc trò chuyện khác.");
    case "ALREADY_IN_QUEUE":
      return appError(409, "ALREADY_IN_QUEUE", "Bạn đã ở trong hàng đợi ghép cặp.");
    case "QUEUE_COOLDOWN_ACTIVE":
      return appError(
        429,
        "QUEUE_COOLDOWN_ACTIVE",
        "Bạn vừa rời hàng đợi liên tiếp quá nhanh, vui lòng thử lại sau ít giây.",
      );
    case "DATE_MODE_DISABLED":
      return appError(
        400,
        "DATE_MODE_DISABLED",
        "Bạn cần bật chế độ hẹn hò trong hồ sơ trước khi tham gia hàng đợi này.",
      );
    case "SPARK_NOT_FOUND":
      return appError(404, "SPARK_NOT_FOUND", "Không tìm thấy phiên ghép cặp.");
    case "SPARK_NOT_ENDED":
      return appError(
        409,
        "SPARK_NOT_ENDED",
        "Phiên ghép cặp chưa kết thúc nên chưa thể gửi quyết định kết nối.",
      );
    case "DECISION_WINDOW_CLOSED":
      return appError(
        409,
        "DECISION_WINDOW_CLOSED",
        "Đã hết thời gian gửi quyết định kết nối cho phiên này.",
      );
    case "DECISION_ALREADY_SUBMITTED":
      return appError(
        409,
        "DECISION_ALREADY_SUBMITTED",
        "Bạn đã gửi quyết định kết nối khác cho phiên này trước đó.",
      );
    case "IDEMPOTENCY_KEY_REUSED":
      return appError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "Khóa chống trùng lặp đã được dùng cho một yêu cầu khác.",
      );
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled spark failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createSparkRoutes(sparkService: SparkService): AppRouter {
  const router = appFactory.createApp();

  router.post("/queue", async (c) => {
    const body = await parseJsonBody(c, JoinQueueBodySchema);
    const result = await sparkService.joinQueue(getAuth(c), body);

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json(result.outcome);
  });

  router.delete("/queue", async (c) => {
    const result = await sparkService.leaveQueue(getAuth(c));

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({ left: result.left });
  });

  router.get("/session", async (c) => {
    const result = await sparkService.getStatus(getAuth(c));

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({
      activeSession: result.activeSession,
      queueEntry: result.queueEntry,
      cooldownUntil: result.cooldownUntil,
    });
  });

  router.post("/sessions/:sessionId/end", async (c) => {
    const params = parseParams(c, SparkSessionIdParamsSchema);
    const result = await sparkService.endSession(getAuth(c), params.sessionId);

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({ session: result.session });
  });

  router.post("/sessions/:sessionId/skip", async (c) => {
    const params = parseParams(c, SparkSessionIdParamsSchema);
    const result = await sparkService.skipSession(getAuth(c), params.sessionId);

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({ session: result.session });
  });

  router.post("/sessions/:sessionId/decision", async (c) => {
    const idempotencyKey = requireIdempotencyKey(c);
    const params = parseParams(c, SparkSessionIdParamsSchema);
    const body = await parseJsonBody(c, SubmitDecisionBodySchema);

    const result = await sparkService.submitDecision(getAuth(c), {
      sessionId: params.sessionId,
      decision: body.decision,
      idempotencyKey,
    });

    if (!result.ok) {
      throw toSparkAppError(result.reason);
    }

    return c.json({ decision: result.receipt });
  });

  return router;
}
