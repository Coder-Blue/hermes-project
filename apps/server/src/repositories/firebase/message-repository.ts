import { FieldPath } from "firebase-admin/firestore";
import * as v from "valibot";
import {
  applyDeliveryReceipt,
  applyReadReceipt,
  encodeMessageCursor,
  getConversationPartnerId,
} from "../../domain/conversation.js";
import { appError } from "../../lib/app-error.js";
import {
  FirestoreMessageQuerySchema,
  FirestoreMessageReceiptSchema,
} from "../../schemas/firestore-chat.schema.js";
import type { MessageRecord } from "../../types/domain.js";
import type { MessageFirestoreClient, MessageFirestoreDocRefLike } from "../../types/firebase.js";
import type { MarkMessagesReceiptResult, MessageRepository } from "../message-repository.js";
import { withFirestoreBoundary } from "./firestore-boundary.js";
import { decodeMessage, encodeMessage, validateMessageId } from "./message-documents.js";
import { decodeConversation, validateConversationId } from "./social-documents.js";

export type {
  MessageFirestoreClient,
  MessageFirestoreDocRefLike,
  MessageFirestoreQueryLike,
} from "../../types/firebase.js";

function collectionPath(rawConversationId: string): string {
  return `conversations/${validateConversationId(rawConversationId)}/messages`;
}

export function createFirestoreMessageRepository<TRef extends MessageFirestoreDocRefLike>(
  db: MessageFirestoreClient<TRef>,
): MessageRepository {
  async function findByIds(
    conversationId: string,
    messageIds: readonly string[],
  ): Promise<MessageRecord[]> {
    const path = collectionPath(conversationId);
    const ids = [...new Set(messageIds.map(validateMessageId))];

    if (ids.length === 0) {
      return [];
    }

    return withFirestoreBoundary(async () => {
      const snapshots = await db.getAll(...ids.map((id) => db.doc(`${path}/${id}`)));

      const byId = new Map(
        snapshots.map((snapshot) => [snapshot.id, decodeMessage(conversationId, snapshot)]),
      );

      return ids.flatMap((id) => {
        const message = byId.get(id);

        return message == null ? [] : [message];
      });
    });
  }

  async function markReceipt(
    conversationId: string,
    messageIds: readonly string[],
    recipientId: string,
    at: string,
    kind: "delivered" | "read",
  ): Promise<MarkMessagesReceiptResult> {
    const path = collectionPath(conversationId);
    const ids = [...new Set(messageIds.map(validateMessageId))];
    const parsed = v.safeParse(FirestoreMessageReceiptSchema, { messageIds, recipientId, at });

    if (!parsed.success) {
      throw appError(400, "INVALID_MESSAGE_RECEIPT", "Dữ liệu xác nhận tin nhắn không hợp lệ.");
    }

    if (ids.length === 0) {
      return { messages: [], changedIds: [] };
    }

    return withFirestoreBoundary(() =>
      db.runTransaction(async (transaction) => {
        const conversation = decodeConversation(
          await transaction.get(db.doc(`conversations/${conversationId}`)),
        );

        if (conversation === null || getConversationPartnerId(conversation, recipientId) === null) {
          return { messages: [], changedIds: [] };
        }

        const refs = ids.map((id) => db.doc(`${path}/${id}`));
        const snapshots = await transaction.getAll(...refs);
        const messages: MessageRecord[] = [];
        const changedIds: string[] = [];

        for (const snapshot of snapshots) {
          const message = decodeMessage(conversationId, snapshot);

          if (message === null) {
            continue;
          }

          const outcome =
            kind === "read"
              ? applyReadReceipt(message, recipientId, at)
              : applyDeliveryReceipt(message, recipientId, at);

          if (!outcome.ok) {
            continue;
          }

          messages.push(outcome.message);

          if (outcome.changed) {
            transaction.set(db.doc(`${path}/${message.id}`), encodeMessage(outcome.message));
            changedIds.push(message.id);
          }
        }

        const byId = new Map(messages.map((message) => [message.id, message]));

        return {
          messages: ids.flatMap((id) => {
            const found = byId.get(id);

            return found === undefined ? [] : [found];
          }),
          changedIds: ids.filter((id) => changedIds.includes(id)),
        };
      }),
    );
  }

  return {
    async create(message) {
      const path = collectionPath(message.conversationId);
      const encoded = encodeMessage(message);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction) => {
          const parent = db.doc(`conversations/${message.conversationId}`);
          const reference = db.doc(`${path}/${message.id}`);
          const [parentSnapshot, existing] = await transaction.getAll(parent, reference);

          if (parentSnapshot === undefined || existing === undefined) {
            throw appError(503, "PERSISTENCE_UNAVAILABLE", "Không thể lưu tin nhắn.");
          }

          const conversation = decodeConversation(parentSnapshot);

          if (conversation === null) {
            throw appError(404, "CONVERSATION_NOT_FOUND", "Không tìm thấy cuộc trò chuyện.");
          }

          if (getConversationPartnerId(conversation, encoded.sender_id) === null) {
            throw appError(403, "NOT_CONVERSATION_MEMBER", "Bạn không thuộc cuộc trò chuyện này.");
          }

          if (decodeMessage(message.conversationId, existing) !== null) {
            return;
          }

          transaction.create(reference, encoded);

          if (conversation.lastMessageAt === null || conversation.lastMessageAt < encoded.sent_at) {
            transaction.update(parent, { last_message_at: encoded.sent_at });
          }
        }),
      );
    },

    async findById(conversationId, messageId) {
      const found = await findByIds(conversationId, [messageId]);

      return found[0] ?? null;
    },

    findByIds,

    async listByConversation(params) {
      const path = collectionPath(params.conversationId);
      const parsed = v.safeParse(FirestoreMessageQuerySchema, params);

      if (!parsed.success) {
        throw appError(400, "INVALID_MESSAGE_QUERY", "Thông tin phân trang tin nhắn không hợp lệ.");
      }

      const { limit, cursor } = parsed.output;

      return withFirestoreBoundary(async () => {
        let query = db
          .collection(path)
          .where("conversation_id", "==", params.conversationId)
          .orderBy("sent_at", "desc")
          .orderBy(FieldPath.documentId(), "desc");

        if (cursor !== undefined) {
          query = query.startAfter(cursor.sentAt, cursor.messageId);
        }

        const snapshots = await query.limit(limit + 1).get();

        const items = snapshots.docs.slice(0, limit).flatMap((snapshot) => {
          const message = decodeMessage(params.conversationId, snapshot);

          return message === null ? [] : [message];
        });

        const last = items.at(-1);

        return {
          items,
          nextCursor:
            snapshots.size > limit && last !== undefined
              ? encodeMessageCursor({ sentAt: last.sentAt, messageId: last.id })
              : null,
        };
      });
    },

    markDelivered(conversationId, messageIds, recipientId, at) {
      return markReceipt(conversationId, messageIds, recipientId, at, "delivered");
    },

    markRead(conversationId, messageIds, recipientId, at) {
      return markReceipt(conversationId, messageIds, recipientId, at, "read");
    },
  };
}
