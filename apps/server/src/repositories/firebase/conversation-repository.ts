import type { ConversationRecord } from "../../domain/social.js";
import type {
  ConversationFirestoreClient,
  ConversationFirestoreDocRefLike,
  ConversationFirestoreQueryLike,
} from "../../types/firebase.js";
import type {
  ConversationRepository,
  CreateConversationResult,
} from "../conversation-repository.js";
import { validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import {
  decodeConversation,
  decodeConversationLock,
  encodeConversation,
  makeConversationLockId,
  validateConversationId,
  validateFriendshipId,
} from "./social-documents.js";

const CONVERSATIONS_COLLECTION = "conversations";
const CONVERSATION_FRIENDSHIPS_COLLECTION = "conversation_friendships";

export type {
  ConversationFirestoreClient,
  ConversationFirestoreDocRefLike,
  ConversationFirestoreQueryLike,
} from "../../types/firebase.js";

export function createFirestoreConversationRepository<
  TDocRef extends ConversationFirestoreDocRefLike,
  TQuery extends ConversationFirestoreQueryLike,
>(db: ConversationFirestoreClient<TDocRef, TQuery>): ConversationRepository {
  return {
    async findById(rawId: string): Promise<ConversationRecord | null> {
      const conversationId = validateConversationId(rawId);

      return withFirestoreBoundary(async () =>
        decodeConversation(await db.collection(CONVERSATIONS_COLLECTION).doc(conversationId).get()),
      );
    },

    async findByFriendshipId(rawFriendshipId: string): Promise<ConversationRecord | null> {
      validateFriendshipId(rawFriendshipId);
      const lockId = makeConversationLockId(rawFriendshipId);

      return withFirestoreBoundary(async () => {
        const conversationId = decodeConversationLock(
          await db.collection(CONVERSATION_FRIENDSHIPS_COLLECTION).doc(lockId).get(),
        );

        if (conversationId === null) {
          return null;
        }

        return decodeConversation(
          await db.collection(CONVERSATIONS_COLLECTION).doc(conversationId).get(),
        );
      });
    },

    async listByUserId(rawUserId: string): Promise<ConversationRecord[]> {
      const userId = validateUserId(rawUserId);

      return withFirestoreBoundary(async () => {
        const collection = db.collection(CONVERSATIONS_COLLECTION);

        const [lowSnap, highSnap] = await Promise.all([
          collection.where("user_low", "==", userId).get(),
          collection.where("user_high", "==", userId).get(),
        ]);

        const byId = new Map<string, ConversationRecord>();

        for (const doc of [...lowSnap.docs, ...highSnap.docs]) {
          const decoded = decodeConversation(doc);

          if (decoded !== null) {
            byId.set(decoded.id, decoded);
          }
        }

        return [...byId.values()].toSorted(
          (left, right) =>
            left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
        );
      });
    },

    async createIfAbsent(conversation: ConversationRecord): Promise<CreateConversationResult> {
      const conversationId = validateConversationId(conversation.id);
      const lockId = makeConversationLockId(conversation.friendshipId);
      const encoded = encodeConversation(conversation);

      return withFirestoreBoundary(() => {
        const convRef = db.collection(CONVERSATIONS_COLLECTION).doc(conversationId);
        const lockRef = db.collection(CONVERSATION_FRIENDSHIPS_COLLECTION).doc(lockId);

        return db.runTransaction(async (transaction): Promise<CreateConversationResult> => {
          const [convSnap, lockSnap] = await Promise.all([
            transaction.get(convRef),
            transaction.get(lockRef),
          ]);

          const existingById = decodeConversation(convSnap);

          if (existingById !== null) {
            return { created: false, conversation: existingById };
          }

          const lockedConversationId = decodeConversationLock(lockSnap);

          if (lockedConversationId !== null) {
            const existingByLock = decodeConversation(
              await transaction.get(
                db.collection(CONVERSATIONS_COLLECTION).doc(lockedConversationId),
              ),
            );

            if (existingByLock !== null) {
              return { created: false, conversation: existingByLock };
            }
          }

          transaction.set(convRef, encoded);
          transaction.set(lockRef, { conversation_id: conversationId });

          return { created: true, conversation: { ...conversation } };
        });
      });
    },

    async touchLastMessage(rawId: string, lastMessageAt: string): Promise<void> {
      const conversationId = validateConversationId(rawId);

      return withFirestoreBoundary(() => {
        const convRef = db.collection(CONVERSATIONS_COLLECTION).doc(conversationId);

        return db.runTransaction(async (transaction): Promise<void> => {
          const existing = decodeConversation(await transaction.get(convRef));

          if (existing === null) {
            return;
          }

          if (existing.lastMessageAt !== null && existing.lastMessageAt >= lastMessageAt) {
            return;
          }

          transaction.set(convRef, encodeConversation({ ...existing, lastMessageAt }));
        });
      });
    },
  };
}
