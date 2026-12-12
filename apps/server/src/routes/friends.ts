import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import { parseJsonBody, parseParams, requireIdempotencyKey } from "../middleware/validate.js";
import {
  BlockUserBodySchema,
  BlockedUserIdParamsSchema,
  FriendIdParamsSchema,
} from "../schemas/social.schema.js";
import type { SocialFailureReason, SocialService } from "../services/social-service.js";

export function toSocialAppError(reason: SocialFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return appError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi sử dụng tính năng này.",
      );
    case "CANNOT_FRIEND_SELF":
      return appError(
        400,
        "CANNOT_FRIEND_SELF",
        "Không thể thực hiện thao tác kết bạn với chính mình.",
      );
    case "CANNOT_BLOCK_SELF":
      return appError(400, "CANNOT_BLOCK_SELF", "Không thể tự chặn chính mình.");
    case "USER_NOT_FOUND":
      return appError(404, "USER_NOT_FOUND", "Không tìm thấy người dùng.");
    case "SELF_REPORT_NOT_ALLOWED":
      return appError(400, "SELF_REPORT_NOT_ALLOWED", "Không thể tự báo cáo chính mình.");
    case "REPORTED_USER_NOT_FOUND":
      return appError(404, "REPORTED_USER_NOT_FOUND", "Không tìm thấy người dùng bị báo cáo.");
    case "SPARK_NOT_FOUND":
      return appError(404, "SPARK_NOT_FOUND", "Không tìm thấy phiên ghép cặp đính kèm.");
    case "REPORT_SPARK_FORBIDDEN":
      return appError(
        403,
        "REPORT_SPARK_FORBIDDEN",
        "Bạn không có quyền đính kèm phiên ghép cặp này vào báo cáo.",
      );
    case "IDEMPOTENCY_KEY_REUSED":
      return appError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "Khóa chống trùng lặp đã được dùng cho một yêu cầu khác.",
      );
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled social failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createFriendsRoutes(socialService: SocialService): AppRouter {
  const router = appFactory.createApp();

  router.get("/", async (c) => {
    const result = await socialService.listFriends(getAuth(c));

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ friends: result.friends });
  });

  router.get("/presence", async (c) => {
    const result = await socialService.listFriendsPresence(getAuth(c));

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ presences: result.presences });
  });

  router.delete("/:friendId", async (c) => {
    const params = parseParams(c, FriendIdParamsSchema);
    const result = await socialService.removeFriend(getAuth(c), params.friendId);

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ removed: result.removed });
  });

  router.get("/blocks", async (c) => {
    const result = await socialService.listBlocks(getAuth(c));

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ blocks: result.blocks });
  });

  router.post("/blocks", async (c) => {
    const idempotencyKey = requireIdempotencyKey(c);
    const body = await parseJsonBody(c, BlockUserBodySchema);

    const result = await socialService.blockUser(getAuth(c), {
      userId: body.userId,
      idempotencyKey,
    });

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ block: result.block });
  });

  router.delete("/blocks/:userId", async (c) => {
    const params = parseParams(c, BlockedUserIdParamsSchema);
    const result = await socialService.unblockUser(getAuth(c), params.userId);

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ unblocked: result.unblocked });
  });

  return router;
}
