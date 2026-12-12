import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import { parseJsonBody, parseParams, requireIdempotencyKey } from "../middleware/validate.js";
import { CallIdParamsSchema, InviteCallBodySchema } from "../schemas/call.schema.js";
import type { CallFailureReason, CallService } from "../services/call-service.js";

export function toCallAppError(reason: CallFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return appError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi sử dụng tính năng này.",
      );
    case "CANNOT_CALL_SELF":
      return appError(400, "CANNOT_CALL_SELF", "Không thể tự gọi điện cho chính mình.");
    case "USER_NOT_FOUND":
      return appError(404, "USER_NOT_FOUND", "Không tìm thấy người dùng để thực hiện cuộc gọi.");
    case "PAIR_BLOCKED":
      return appError(
        403,
        "PAIR_BLOCKED",
        "Không thể thực hiện cuộc gọi do trạng thái chặn giữa hai người dùng.",
      );
    case "NOT_FRIENDS":
      return appError(403, "NOT_FRIENDS", "Bạn chỉ có thể gọi trực tiếp cho bạn bè.");
    case "FRIENDSHIP_INACTIVE":
      return appError(
        403,
        "FRIENDSHIP_INACTIVE",
        "Quan hệ bạn bè không còn hiệu lực nên không thể chấp nhận cuộc gọi.",
      );
    case "CALLER_BUSY":
      return appError(
        409,
        "CALLER_BUSY",
        "Bạn đang có một cuộc gọi khác đang đổ chuông hoặc đang diễn ra.",
      );
    case "CALLEE_BUSY":
      return appError(409, "CALLEE_BUSY", "Người nhận hiện đang bận trong một cuộc gọi khác.");
    case "CALL_ALREADY_EXISTS":
      return appError(409, "CALL_ALREADY_EXISTS", "Không thể tạo cuộc gọi trực tiếp mới.");
    case "CALL_NOT_FOUND":
      return appError(404, "CALL_NOT_FOUND", "Không tìm thấy cuộc gọi trực tiếp.");
    case "NOT_CALL_PARTICIPANT":
      return appError(403, "NOT_CALL_PARTICIPANT", "Bạn không thuộc cuộc gọi trực tiếp này.");
    case "NOT_CALL_CALLEE":
      return appError(
        403,
        "NOT_CALL_CALLEE",
        "Chỉ người nhận cuộc gọi mới có thể chấp nhận hoặc từ chối.",
      );
    case "CALL_NOT_RINGING":
      return appError(409, "CALL_NOT_RINGING", "Cuộc gọi không còn ở trạng thái đổ chuông.");
    case "CALL_MISSED":
      return appError(409, "CALL_MISSED", "Cuộc gọi đã nhỡ do quá thời gian chờ trả lời.");
    case "CALL_ALREADY_ENDED":
      return appError(409, "CALL_ALREADY_ENDED", "Cuộc gọi trực tiếp này đã kết thúc.");
    case "IDEMPOTENCY_KEY_REUSED":
      return appError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "Khóa chống trùng lặp đã được dùng cho một yêu cầu khác.",
      );
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled call failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createCallRoutes(callService: CallService): AppRouter {
  const router = appFactory.createApp();

  router.get("/active", async (c) => {
    const result = await callService.getActiveCall(getAuth(c));

    if (!result.ok) {
      throw toCallAppError(result.reason);
    }

    return c.json({ call: result.call });
  });

  router.post("/", async (c) => {
    const idempotencyKey = requireIdempotencyKey(c);
    const body = await parseJsonBody(c, InviteCallBodySchema);

    const result = await callService.inviteCall(getAuth(c), {
      calleeId: body.calleeId,
      idempotencyKey,
    });

    if (!result.ok) {
      throw toCallAppError(result.reason);
    }

    return c.json({ call: result.call }, 201);
  });

  router.get("/:callId", async (c) => {
    const params = parseParams(c, CallIdParamsSchema);
    const result = await callService.getCall(getAuth(c), params.callId);

    if (!result.ok) {
      throw toCallAppError(result.reason);
    }

    return c.json({ call: result.call });
  });

  router.post("/:callId/accept", async (c) => {
    const params = parseParams(c, CallIdParamsSchema);
    const result = await callService.acceptCall(getAuth(c), params.callId);

    if (!result.ok) {
      throw toCallAppError(result.reason);
    }

    return c.json({ call: result.call });
  });

  router.post("/:callId/decline", async (c) => {
    const params = parseParams(c, CallIdParamsSchema);
    const result = await callService.declineCall(getAuth(c), params.callId);

    if (!result.ok) {
      throw toCallAppError(result.reason);
    }

    return c.json({ call: result.call });
  });

  router.post("/:callId/end", async (c) => {
    const params = parseParams(c, CallIdParamsSchema);
    const result = await callService.endCall(getAuth(c), params.callId);

    if (!result.ok) {
      throw toCallAppError(result.reason);
    }

    return c.json({ call: result.call });
  });

  return router;
}
