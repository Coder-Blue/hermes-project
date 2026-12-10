import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import type { ChatMessageRecord, ConversationRecord } from "../domain/conversation.js";
import { type CursorPage, decodeOpaqueCursor, encodeOpaqueCursor } from "../lib/pagination.js";

const ConversationSchema = v.object({
  id: v.string(),
  friendship_id: v.string(),
  user_low: v.string(),
  user_high: v.string(),
  last_message_at: v.nullable(v.string()),
  created_at: v.string(),
});

const MessageSchema = v.object({
  id: v.string(),
  conversation_id: v.string(),
  sender_id: v.string(),
  body: v.string(),
  sent_at: v.string(),
  delivered_at: v.nullable(v.string()),
  read_at: v.nullable(v.string()),
});

export interface ChatRepository {
  findConversationById(conversationId: string): Promise<ConversationRecord | null>;
  listConversationsForUser(userId: string): Promise<readonly ConversationRecord[]>;
  listMessages(
    conversationId: string,
    limit: number,
    cursor?: string,
  ): Promise<CursorPage<ChatMessageRecord>>;
  saveMessage(message: ChatMessageRecord): Promise<void>;
  markMessagesRead(conversationId: string, readerId: string, readAt: string): Promise<number>;
}

function mapConversation(raw: v.InferOutput<typeof ConversationSchema>): ConversationRecord {
  return {
    id: raw.id,
    friendshipId: raw.friendship_id,
    userLow: raw.user_low,
    userHigh: raw.user_high,
    lastMessageAt: raw.last_message_at,
    createdAt: raw.created_at,
  };
}

function mapMessage(raw: v.InferOutput<typeof MessageSchema>): ChatMessageRecord {
  return {
    id: raw.id,
    conversationId: raw.conversation_id,
    senderId: raw.sender_id,
    body: raw.body,
    sentAt: raw.sent_at,
    deliveredAt: raw.delivered_at,
    readAt: raw.read_at,
  };
}

/**
 * Firestore-backed repository for `conversations` and their `messages` subcollection.
 */
export function createFirestoreChatRepository(firestore: Firestore): ChatRepository {
  const conversations = firestore.collection("conversations");

  return {
    async findConversationById(conversationId: string): Promise<ConversationRecord | null> {
      const snap = await conversations.doc(conversationId).get();

      if (!snap.exists) {
        return null;
      }

      return mapConversation(v.parse(ConversationSchema, snap.data()));
    },

    async listConversationsForUser(userId: string): Promise<readonly ConversationRecord[]> {
      const [asLow, asHigh] = await Promise.all([
        conversations.where("user_low", "==", userId).get(),
        conversations.where("user_high", "==", userId).get(),
      ]);

      return [...asLow.docs, ...asHigh.docs].map((doc) =>
        mapConversation(v.parse(ConversationSchema, doc.data())),
      );
    },

    async listMessages(
      conversationId: string,
      limit: number,
      cursor?: string,
    ): Promise<CursorPage<ChatMessageRecord>> {
      let query = conversations
        .doc(conversationId)
        .collection("messages")
        .orderBy("sent_at", "desc")
        .limit(limit + 1);

      if (cursor !== undefined) {
        const decodedSentAt = decodeOpaqueCursor(cursor);

        if (decodedSentAt !== null) {
          query = query.startAfter(decodedSentAt);
        }
      }

      const snap = await query.get();
      const hasMore = snap.docs.length > limit;
      const pageDocs = hasMore ? snap.docs.slice(0, limit) : snap.docs;

      const items = pageDocs.map((doc) => mapMessage(v.parse(MessageSchema, doc.data())));

      const lastItem = items[items.length - 1];

      return {
        items,
        nextCursor: hasMore && lastItem !== undefined ? encodeOpaqueCursor(lastItem.sentAt) : null,
      };
    },

    async saveMessage(message: ChatMessageRecord): Promise<void> {
      const convRef = conversations.doc(message.conversationId);
      const msgRef = convRef.collection("messages").doc(message.id);

      await firestore.runTransaction(async (tx) => {
        tx.set(msgRef, {
          id: message.id,
          conversation_id: message.conversationId,
          sender_id: message.senderId,
          body: message.body,
          sent_at: message.sentAt,
          delivered_at: message.deliveredAt,
          read_at: message.readAt,
        });

        tx.update(convRef, {
          last_message_at: message.sentAt,
        });
      });
    },

    async markMessagesRead(
      conversationId: string,
      readerId: string,
      readAt: string,
    ): Promise<number> {
      const snap = await conversations
        .doc(conversationId)
        .collection("messages")
        .where("read_at", "==", null)
        .get();

      const batch = firestore.batch();
      let updated = 0;

      for (const doc of snap.docs) {
        const parsed = mapMessage(v.parse(MessageSchema, doc.data()));

        if (parsed.senderId !== readerId) {
          batch.update(doc.ref, { read_at: readAt });
          updated += 1;
        }
      }

      if (updated > 0) {
        await batch.commit();
      }

      return updated;
    },
  };
}

/**
 * In-memory chat repository for unit and route tests.
 */
export function createInMemoryChatRepository(
  conversationsStore?: Map<string, ConversationRecord>,
): ChatRepository {
  const conversations = conversationsStore ?? new Map<string, ConversationRecord>();

  const messagesByConv = new Map<string, ChatMessageRecord[]>();

  return {
    async findConversationById(conversationId: string): Promise<ConversationRecord | null> {
      return conversations.get(conversationId) ?? null;
    },

    async listConversationsForUser(userId: string): Promise<readonly ConversationRecord[]> {
      const result: ConversationRecord[] = [];

      for (const conv of conversations.values()) {
        if (conv.userLow === userId || conv.userHigh === userId) {
          result.push(conv);
        }
      }

      return result;
    },

    async listMessages(
      conversationId: string,
      limit: number,
      cursor?: string,
    ): Promise<CursorPage<ChatMessageRecord>> {
      const all = (messagesByConv.get(conversationId) ?? []).toSorted((a, b) =>
        b.sentAt.localeCompare(a.sentAt),
      );

      let startIndex = 0;

      if (cursor !== undefined) {
        const decodedId = decodeOpaqueCursor(cursor);

        if (decodedId !== null) {
          const foundIdx = all.findIndex((item) => item.id === decodedId);

          if (foundIdx >= 0) {
            startIndex = foundIdx + 1;
          }
        }
      }

      const slice = all.slice(startIndex, startIndex + limit);
      const hasMore = startIndex + limit < all.length;
      const lastItem = slice[slice.length - 1];

      return {
        items: slice,
        nextCursor: hasMore && lastItem !== undefined ? encodeOpaqueCursor(lastItem.id) : null,
      };
    },

    async saveMessage(message: ChatMessageRecord): Promise<void> {
      const existingList = messagesByConv.get(message.conversationId) ?? [];

      messagesByConv.set(message.conversationId, [...existingList, message]);

      const conv = conversations.get(message.conversationId);

      if (conv !== undefined) {
        conversations.set(message.conversationId, {
          ...conv,
          lastMessageAt: message.sentAt,
        });
      }
    },

    async markMessagesRead(
      conversationId: string,
      readerId: string,
      readAt: string,
    ): Promise<number> {
      const existingList = messagesByConv.get(conversationId) ?? [];
      let updated = 0;

      const nextList = existingList.map((msg) => {
        if (msg.senderId !== readerId && msg.readAt === null) {
          updated += 1;

          return { ...msg, readAt };
        }

        return msg;
      });

      messagesByConv.set(conversationId, nextList);

      return updated;
    },
  };
}
