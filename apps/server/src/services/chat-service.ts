import type { AuthPrincipal } from "../domain/auth.js";
import {
  DEFAULT_MESSAGE_PAGE_LIMIT,
  decodeMessageCursor,
  getConversationPartnerId,
} from "../domain/conversation.js";
import { toFriendUser } from "../domain/social.js";
import type { ConversationRecord, MessageRecord } from "../types/domain.js";
import type {
  AcknowledgeDeliveryResult,
  ChatFailureReason,
  ChatService,
  ChatServiceDependencies,
  ConversationSummary,
  ListConversationsResult,
  ListMessagesResult,
  MarkMessagesReadResult,
  SendMessageResult,
} from "../types/services.js";
import { resolveEligibleUser } from "./eligibility.js";

export type {
  AcknowledgeDeliveryResult,
  ChatFailureReason,
  ChatService,
  ChatServiceDependencies,
  ConversationSummary,
  ListConversationsResult,
  ListMessagesResult,
  MarkMessagesReadResult,
  SendMessageResult,
};

type AuthorizedConversation =
  | { ok: true; conversation: ConversationRecord; partnerId: string }
  | { ok: false; reason: ChatFailureReason };

export function createChatService(deps: ChatServiceDependencies): ChatService {
  async function authorizeConversationAccess(
    uid: string,
    conversationId: string,
  ): Promise<AuthorizedConversation> {
    const conversation = await deps.conversations.findById(conversationId);

    if (conversation === null) {
      return { ok: false, reason: "CONVERSATION_NOT_FOUND" };
    }

    const partnerId = getConversationPartnerId(conversation, uid);

    if (partnerId === null) {
      return { ok: false, reason: "NOT_CONVERSATION_MEMBER" };
    }

    if (await deps.blocks.isBlocked(uid, partnerId)) {
      return { ok: false, reason: "PAIR_BLOCKED" };
    }

    const friendship = await deps.friendships.findByUsers(uid, partnerId);

    if (friendship === null || friendship.removedAt !== null) {
      return { ok: false, reason: "FRIENDSHIP_INACTIVE" };
    }

    return { ok: true, conversation, partnerId };
  }

  return {
    async listConversations(principal: AuthPrincipal): Promise<ListConversationsResult> {
      const uid = principal.uid;
      const eligibilityFailure = await resolveEligibleUser(deps.users, uid);

      if (eligibilityFailure !== null) {
        return { ok: false, reason: eligibilityFailure };
      }

      const [userConversations, activeFriendships] = await Promise.all([
        deps.conversations.listByUserId(uid),
        deps.friendships.listByUserId(uid),
      ]);

      if (userConversations.length === 0 || activeFriendships.length === 0) {
        return { ok: true, conversations: [] };
      }

      const activeFriendshipIds = new Set(
        activeFriendships.filter((item) => item.removedAt === null).map((item) => item.id),
      );

      const accessible: Array<{ conversation: ConversationRecord; partnerId: string }> = [];

      for (const conversation of userConversations) {
        if (!activeFriendshipIds.has(conversation.friendshipId)) {
          continue;
        }

        const partnerId = getConversationPartnerId(conversation, uid);

        if (partnerId === null) {
          continue;
        }

        accessible.push({ conversation, partnerId });
      }

      if (accessible.length === 0) {
        return { ok: true, conversations: [] };
      }

      const partnerIds = accessible.map((item) => item.partnerId);

      const blockedPeerIds = new Set(
        await deps.blocks.blockedPeerIds(uid, [...new Set(partnerIds)]),
      );

      const visible = accessible.filter((item) => !blockedPeerIds.has(item.partnerId));

      if (visible.length === 0) {
        return { ok: true, conversations: [] };
      }

      const [loadedUsers, loadedProfiles] = await Promise.all([
        deps.users.findByIds(partnerIds),
        deps.profiles.findByUserIds(partnerIds),
      ]);

      const usersById = new Map(loadedUsers.map((user) => [user.id, user]));
      const profilesById = new Map(loadedProfiles.map((profile) => [profile.userId, profile]));

      const summaries: ConversationSummary[] = [];

      for (const item of visible) {
        const partner = usersById.get(item.partnerId);

        if (partner === undefined || partner.isSuspended) {
          continue;
        }

        const profile = profilesById.get(item.partnerId);

        summaries.push({
          id: item.conversation.id,
          friendshipId: item.conversation.friendshipId,
          partner: toFriendUser(partner),
          partnerAvatarUrl: profile?.avatarUrl ?? null,
          createdAt: item.conversation.createdAt,
          lastMessageAt: item.conversation.lastMessageAt,
        });
      }

      summaries.sort((left, right) => {
        const leftActivity = left.lastMessageAt ?? left.createdAt;
        const rightActivity = right.lastMessageAt ?? right.createdAt;

        return rightActivity.localeCompare(leftActivity) || left.id.localeCompare(right.id);
      });

      return { ok: true, conversations: summaries };
    },

    async listMessages(
      principal: AuthPrincipal,
      params: { conversationId: string; cursor?: string | undefined; limit?: number | undefined },
    ): Promise<ListMessagesResult> {
      const uid = principal.uid;
      const eligibilityFailure = await resolveEligibleUser(deps.users, uid);

      if (eligibilityFailure !== null) {
        return { ok: false, reason: eligibilityFailure };
      }

      const access = await authorizeConversationAccess(uid, params.conversationId);

      if (!access.ok) {
        return { ok: false, reason: access.reason };
      }

      let parsedCursor = undefined;

      if (params.cursor !== undefined) {
        const decoded = decodeMessageCursor(params.cursor);

        if (decoded === null) {
          return { ok: false, reason: "INVALID_CURSOR" };
        }

        parsedCursor = decoded;
      }

      const page = await deps.messages.listByConversation({
        conversationId: access.conversation.id,
        limit: params.limit ?? DEFAULT_MESSAGE_PAGE_LIMIT,
        cursor: parsedCursor,
      });

      return {
        ok: true,
        messages: page.items,
        nextCursor: page.nextCursor,
      };
    },

    async sendMessage(
      principal: AuthPrincipal,
      params: { conversationId: string; body: string; idempotencyKey: string },
    ): Promise<SendMessageResult> {
      const uid = principal.uid;
      const eligibilityFailure = await resolveEligibleUser(deps.users, uid);

      if (eligibilityFailure !== null) {
        return { ok: false, reason: eligibilityFailure };
      }

      const execution = await deps.idempotency.execute<SendMessageResult>({
        scope: "chat.send",
        actorId: uid,
        key: params.idempotencyKey,
        payload: {
          conversationId: params.conversationId,
          body: params.body,
        },
        async run(): Promise<SendMessageResult> {
          const access = await authorizeConversationAccess(uid, params.conversationId);

          if (!access.ok) {
            return { ok: false, reason: access.reason };
          }

          const nowIso = deps.clock().toISOString();

          const message: MessageRecord = {
            id: deps.idGenerator(),
            conversationId: access.conversation.id,
            senderId: uid,
            body: params.body,
            sentAt: nowIso,
            deliveredAt: null,
            readAt: null,
          };

          await deps.messages.create(message);
          await deps.conversations.touchLastMessage(access.conversation.id, nowIso);

          if (deps.onEvent !== undefined) {
            await deps.onEvent({
              type: "chat.message.sent",
              conversationId: access.conversation.id,
              message: { ...message },
              recipientId: access.partnerId,
              occurredAt: nowIso,
            });
          }

          return { ok: true, message };
        },
      });

      if (!execution.ok) {
        return { ok: false, reason: execution.reason };
      }

      return execution.value;
    },

    async acknowledgeDelivery(
      principal: AuthPrincipal,
      params: { conversationId: string; messageIds: readonly string[] },
    ): Promise<AcknowledgeDeliveryResult> {
      const uid = principal.uid;
      const eligibilityFailure = await resolveEligibleUser(deps.users, uid);

      if (eligibilityFailure !== null) {
        return { ok: false, reason: eligibilityFailure };
      }

      const access = await authorizeConversationAccess(uid, params.conversationId);

      if (!access.ok) {
        return { ok: false, reason: access.reason };
      }

      const uniqueIds = [...new Set(params.messageIds)];
      const existing = await deps.messages.findByIds(access.conversation.id, uniqueIds);

      if (existing.length !== uniqueIds.length) {
        return { ok: false, reason: "MESSAGE_NOT_FOUND" };
      }

      if (existing.some((item) => item.senderId === uid)) {
        return { ok: false, reason: "CANNOT_ACKNOWLEDGE_OWN_MESSAGE" };
      }

      const nowIso = deps.clock().toISOString();

      const updated = await deps.messages.markDelivered(
        access.conversation.id,
        uniqueIds,
        uid,
        nowIso,
      );

      if (updated.changedIds.length > 0 && deps.onEvent !== undefined) {
        await deps.onEvent({
          type: "chat.delivered",
          conversationId: access.conversation.id,
          messageIds: updated.changedIds,
          deliveredTo: uid,
          deliveredAt: nowIso,
        });
      }

      return { ok: true, messages: updated.messages };
    },

    async markMessagesRead(
      principal: AuthPrincipal,
      params: { conversationId: string; messageIds: readonly string[] },
    ): Promise<MarkMessagesReadResult> {
      const uid = principal.uid;
      const eligibilityFailure = await resolveEligibleUser(deps.users, uid);

      if (eligibilityFailure !== null) {
        return { ok: false, reason: eligibilityFailure };
      }

      const access = await authorizeConversationAccess(uid, params.conversationId);

      if (!access.ok) {
        return { ok: false, reason: access.reason };
      }

      const uniqueIds = [...new Set(params.messageIds)];
      const existing = await deps.messages.findByIds(access.conversation.id, uniqueIds);

      if (existing.length !== uniqueIds.length) {
        return { ok: false, reason: "MESSAGE_NOT_FOUND" };
      }

      if (existing.some((item) => item.senderId === uid)) {
        return { ok: false, reason: "CANNOT_READ_OWN_MESSAGE" };
      }

      const nowIso = deps.clock().toISOString();

      const updated = await deps.messages.markRead(access.conversation.id, uniqueIds, uid, nowIso);

      if (updated.changedIds.length > 0 && deps.onEvent !== undefined) {
        await deps.onEvent({
          type: "chat.read",
          conversationId: access.conversation.id,
          messageIds: updated.changedIds,
          readBy: uid,
          readAt: nowIso,
        });
      }

      return { ok: true, messages: updated.messages };
    },
  };
}
