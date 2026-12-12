import {
  applyDeliveryReceipt,
  applyReadReceipt,
  compareMessagesDesc,
  encodeMessageCursor,
  isMessageBeforeCursor,
} from "../domain/conversation.js";
import type { MessageRecord } from "../types/domain.js";
import type {
  ListMessagesQuery,
  MarkMessagesReceiptResult,
  MessagePage,
  MessageRepository,
} from "../types/repositories.js";

export type { ListMessagesQuery, MarkMessagesReceiptResult, MessagePage, MessageRepository };

function cloneMessage(message: MessageRecord): MessageRecord {
  return { ...message };
}

function makeMessageKey(conversationId: string, messageId: string): string {
  return `${conversationId}:${messageId}`;
}

export function createInMemoryMessageRepository(
  initialMessages: readonly MessageRecord[] = [],
): MessageRepository {
  const store = new Map<string, MessageRecord>(
    initialMessages.map((item) => [
      makeMessageKey(item.conversationId, item.id),
      cloneMessage(item),
    ]),
  );

  return {
    async create(message: MessageRecord): Promise<void> {
      const key = makeMessageKey(message.conversationId, message.id);

      if (!store.has(key)) {
        store.set(key, cloneMessage(message));
      }
    },

    async findById(conversationId: string, messageId: string): Promise<MessageRecord | null> {
      const found = store.get(makeMessageKey(conversationId, messageId));

      return found === undefined ? null : cloneMessage(found);
    },

    async findByIds(
      conversationId: string,
      messageIds: readonly string[],
    ): Promise<MessageRecord[]> {
      const seen = new Set<string>();
      const results: MessageRecord[] = [];

      for (const messageId of messageIds) {
        if (seen.has(messageId)) {
          continue;
        }

        seen.add(messageId);
        const found = store.get(makeMessageKey(conversationId, messageId));

        if (found !== undefined) {
          results.push(cloneMessage(found));
        }
      }

      return results;
    },

    async listByConversation(query: ListMessagesQuery): Promise<MessagePage> {
      const { conversationId, limit, cursor } = query;

      const sorted = [...store.values()]
        .filter((item) => item.conversationId === conversationId)
        .toSorted(compareMessagesDesc);

      const filtered =
        cursor === undefined
          ? sorted
          : sorted.filter((item) => isMessageBeforeCursor(item, cursor));

      const pageItems = filtered.slice(0, limit).map(cloneMessage);
      const hasMore = filtered.length > limit;
      const lastItem = pageItems.at(-1);

      const nextCursor =
        hasMore && lastItem !== undefined
          ? encodeMessageCursor({ sentAt: lastItem.sentAt, messageId: lastItem.id })
          : null;

      return {
        items: pageItems,
        nextCursor,
      };
    },

    async markDelivered(
      conversationId: string,
      messageIds: readonly string[],
      recipientId: string,
      deliveredAt: string,
    ): Promise<MarkMessagesReceiptResult> {
      const seen = new Set<string>();
      const updatedMessages: MessageRecord[] = [];
      const changedIds: string[] = [];

      for (const messageId of messageIds) {
        if (seen.has(messageId)) {
          continue;
        }

        seen.add(messageId);
        const key = makeMessageKey(conversationId, messageId);
        const existing = store.get(key);

        if (existing === undefined) {
          continue;
        }

        const outcome = applyDeliveryReceipt(existing, recipientId, deliveredAt);

        if (!outcome.ok) {
          continue;
        }

        if (outcome.changed) {
          store.set(key, cloneMessage(outcome.message));
          changedIds.push(outcome.message.id);
        }

        updatedMessages.push(cloneMessage(outcome.message));
      }

      return {
        messages: updatedMessages,
        changedIds,
      };
    },

    async markRead(
      conversationId: string,
      messageIds: readonly string[],
      recipientId: string,
      readAt: string,
    ): Promise<MarkMessagesReceiptResult> {
      const seen = new Set<string>();
      const updatedMessages: MessageRecord[] = [];
      const changedIds: string[] = [];

      for (const messageId of messageIds) {
        if (seen.has(messageId)) {
          continue;
        }

        seen.add(messageId);
        const key = makeMessageKey(conversationId, messageId);
        const existing = store.get(key);

        if (existing === undefined) {
          continue;
        }

        const outcome = applyReadReceipt(existing, recipientId, readAt);

        if (!outcome.ok) {
          continue;
        }

        if (outcome.changed) {
          store.set(key, cloneMessage(outcome.message));
          changedIds.push(outcome.message.id);
        }

        updatedMessages.push(cloneMessage(outcome.message));
      }

      return {
        messages: updatedMessages,
        changedIds,
      };
    },
  };
}
