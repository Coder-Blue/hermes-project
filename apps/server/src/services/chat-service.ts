import * as v from "valibot";
import type { Clock } from "../domain/age-gate.js";
import {
  type ChatMessageRecord,
  type ConversationRecord,
  getConversationPeerId,
  isConversationMember,
} from "../domain/conversation.js";
import type { IdempotencyStore } from "../lib/idempotency.js";
import type { CursorPage } from "../lib/pagination.js";
import { HttpError } from "../middleware/error.js";
import type { RealtimeHub } from "../realtime/hub.js";
import type { ChatRepository } from "../repositories/chat-repository.js";
import type { SocialRepository } from "../repositories/social-repository.js";

const CachedMessageSchema = v.object({
  id: v.string(),
  conversationId: v.string(),
  senderId: v.string(),
  body: v.string(),
  sentAt: v.string(),
  deliveredAt: v.nullable(v.string()),
  readAt: v.nullable(v.string()),
});

export interface ChatService {
  listConversations(userId: string): Promise<readonly ConversationRecord[]>;
  listMessages(
    userId: string,
    conversationId: string,
    limit: number,
    cursor?: string,
  ): Promise<CursorPage<ChatMessageRecord>>;
  sendMessage(
    userId: string,
    conversationId: string,
    body: string,
    idempotencyKey: string,
  ): Promise<ChatMessageRecord>;
  markRead(userId: string, conversationId: string): Promise<number>;
}

export interface ChatServiceDependencies {
  readonly chat: ChatRepository;
  readonly social: SocialRepository;
  readonly hub: RealtimeHub;
  readonly idempotency: IdempotencyStore;
  readonly clock: Clock;
}

/**
 * Service handling friend conversations, cursor-paginated messages, and read receipts.
 */
export function createChatService(deps: ChatServiceDependencies): ChatService {
  async function requireMemberAndUnblocked(
    userId: string,
    conversationId: string,
  ): Promise<{ conversation: ConversationRecord; peerId: string }> {
    const conversation = await deps.chat.findConversationById(conversationId);

    if (conversation === null) {
      throw new HttpError(404, "CONVERSATION_NOT_FOUND", "Không tìm thấy cuộc trò chuyện.");
    }

    if (!isConversationMember(conversation, userId)) {
      throw new HttpError(
        403,
        "CONVERSATION_FORBIDDEN",
        "Bạn không có quyền truy cập cuộc trò chuyện này.",
      );
    }

    const peerId = getConversationPeerId(conversation, userId);

    if (peerId === null) {
      throw new HttpError(
        403,
        "CONVERSATION_FORBIDDEN",
        "Bạn không có quyền truy cập cuộc trò chuyện này.",
      );
    }

    const blocked = await deps.social.isBlockedEitherWay(userId, peerId);

    if (blocked) {
      throw new HttpError(
        403,
        "CONVERSATION_BLOCKED",
        "Không thể nhắn tin do người dùng đã bị chặn.",
      );
    }

    return { conversation, peerId };
  }

  return {
    async listConversations(userId: string): Promise<readonly ConversationRecord[]> {
      return deps.chat.listConversationsForUser(userId);
    },

    async listMessages(
      userId: string,
      conversationId: string,
      limit: number,
      cursor?: string,
    ): Promise<CursorPage<ChatMessageRecord>> {
      await requireMemberAndUnblocked(userId, conversationId);

      return deps.chat.listMessages(conversationId, limit, cursor);
    },

    async sendMessage(
      userId: string,
      conversationId: string,
      body: string,
      idempotencyKey: string,
    ): Promise<ChatMessageRecord> {
      const scopeKey = `msg:${userId}:${conversationId}:${idempotencyKey}`;
      const cached = await deps.idempotency.get(scopeKey);

      if (cached !== null) {
        return v.parse(CachedMessageSchema, JSON.parse(cached));
      }

      const { peerId } = await requireMemberAndUnblocked(userId, conversationId);

      const areFriends = await deps.social.areFriends(userId, peerId);

      if (!areFriends) {
        throw new HttpError(403, "NOT_FRIENDS", "Chỉ bạn bè mới có thể gửi tin nhắn.");
      }

      const message: ChatMessageRecord = {
        id: crypto.randomUUID(),
        conversationId,
        senderId: userId,
        body,
        sentAt: deps.clock.nowIso(),
        deliveredAt: null,
        readAt: null,
      };

      await deps.chat.saveMessage(message);

      deps.hub.sendToUser(peerId, {
        version: 1,
        type: "chat.message",
        conversationId,
        messageId: message.id,
        senderId: userId,
        body: message.body,
        sentAt: message.sentAt,
      });

      await deps.idempotency.set(scopeKey, JSON.stringify(message));

      return message;
    },

    async markRead(userId: string, conversationId: string): Promise<number> {
      const { peerId } = await requireMemberAndUnblocked(userId, conversationId);

      const nowIso = deps.clock.nowIso();

      const updated = await deps.chat.markMessagesRead(conversationId, userId, nowIso);

      if (updated > 0) {
        deps.hub.sendToUser(peerId, {
          version: 1,
          type: "chat.read",
          conversationId,
          readerId: userId,
          readAt: nowIso,
        });
      }

      return updated;
    },
  };
}
