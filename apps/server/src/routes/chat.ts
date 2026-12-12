import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import {
  parseJsonBody,
  parseParams,
  parseQuery,
  requireIdempotencyKey,
} from "../middleware/validate.js";
import {
  AcknowledgeDeliveryBodySchema,
  ConversationIdParamsSchema,
  ListMessagesQuerySchema,
  MarkMessagesReadBodySchema,
  SendMessageBodySchema,
} from "../schemas/chat.schema.js";
import type { ChatFailureReason, ChatService } from "../services/chat-service.js";

export function toChatAppError(reason: ChatFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return appError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi sử dụng tính năng này.",
      );
    case "CONVERSATION_NOT_FOUND":
      return appError(404, "CONVERSATION_NOT_FOUND", "Không tìm thấy cuộc trò chuyện.");
    case "NOT_CONVERSATION_MEMBER":
      return appError(
        403,
        "NOT_CONVERSATION_MEMBER",
        "Bạn không phải là thành viên của cuộc trò chuyện này.",
      );
    case "PAIR_BLOCKED":
      return appError(
        403,
        "PAIR_BLOCKED",
        "Không thể trò chuyện vì một trong hai người đã chặn người kia.",
      );
    case "FRIENDSHIP_INACTIVE":
      return appError(
        403,
        "FRIENDSHIP_INACTIVE",
        "Hai bạn không còn là bạn bè nên không thể trò chuyện.",
      );
    case "INVALID_CURSOR":
      return appError(400, "INVALID_CURSOR", "Con trỏ phân trang tin nhắn không hợp lệ.");
    case "MESSAGE_NOT_FOUND":
      return appError(404, "MESSAGE_NOT_FOUND", "Không tìm thấy tin nhắn trong cuộc trò chuyện.");
    case "CANNOT_ACKNOWLEDGE_OWN_MESSAGE":
      return appError(
        403,
        "CANNOT_ACKNOWLEDGE_OWN_MESSAGE",
        "Chỉ người nhận mới có thể xác nhận đã nhận tin nhắn.",
      );
    case "CANNOT_READ_OWN_MESSAGE":
      return appError(
        403,
        "CANNOT_READ_OWN_MESSAGE",
        "Chỉ người nhận mới có thể đánh dấu đã đọc tin nhắn.",
      );
    case "IDEMPOTENCY_KEY_REUSED":
      return appError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "Khóa chống trùng lặp đã được dùng cho một yêu cầu khác.",
      );
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled chat failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createChatRoutes(chatService: ChatService): AppRouter {
  const router = appFactory.createApp();

  router.get("/", async (c) => {
    const result = await chatService.listConversations(getAuth(c));

    if (!result.ok) {
      throw toChatAppError(result.reason);
    }

    return c.json({ conversations: result.conversations });
  });

  router.get("/:conversationId/messages", async (c) => {
    const params = parseParams(c, ConversationIdParamsSchema);
    const query = parseQuery(c, ListMessagesQuerySchema);

    const result = await chatService.listMessages(getAuth(c), {
      conversationId: params.conversationId,
      cursor: query.cursor,
      limit: query.limit,
    });

    if (!result.ok) {
      throw toChatAppError(result.reason);
    }

    return c.json({
      messages: result.messages,
      nextCursor: result.nextCursor,
    });
  });

  router.post("/:conversationId/messages", async (c) => {
    const idempotencyKey = requireIdempotencyKey(c);
    const params = parseParams(c, ConversationIdParamsSchema);
    const body = await parseJsonBody(c, SendMessageBodySchema);

    const result = await chatService.sendMessage(getAuth(c), {
      conversationId: params.conversationId,
      body: body.body,
      idempotencyKey,
    });

    if (!result.ok) {
      throw toChatAppError(result.reason);
    }

    return c.json({ message: result.message }, 201);
  });

  router.post("/:conversationId/delivered", async (c) => {
    const params = parseParams(c, ConversationIdParamsSchema);
    const body = await parseJsonBody(c, AcknowledgeDeliveryBodySchema);

    const result = await chatService.acknowledgeDelivery(getAuth(c), {
      conversationId: params.conversationId,
      messageIds: body.messageIds,
    });

    if (!result.ok) {
      throw toChatAppError(result.reason);
    }

    return c.json({ messages: result.messages });
  });

  router.post("/:conversationId/read", async (c) => {
    const params = parseParams(c, ConversationIdParamsSchema);
    const body = await parseJsonBody(c, MarkMessagesReadBodySchema);

    const result = await chatService.markMessagesRead(getAuth(c), {
      conversationId: params.conversationId,
      messageIds: body.messageIds,
    });

    if (!result.ok) {
      throw toChatAppError(result.reason);
    }

    return c.json({ messages: result.messages });
  });

  return router;
}
