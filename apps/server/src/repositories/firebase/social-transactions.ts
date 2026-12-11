import type { DocumentReference } from "firebase-admin/firestore";
import {
  type BlockRecord,
  type ConversationRecord,
  type FriendshipRecord,
  buildConversationId,
  toCanonicalUserPair,
} from "../../domain/social.js";
import { withFirestoreBoundary } from "./firestore-boundary.js";
import {
  type FirestoreSocialSnapshotLike,
  type FirestoreSocialWriteRecord,
  decodeBlock,
  decodeConversation,
  decodeConversationLock,
  decodeFriendship,
  encodeBlock,
  encodeConversation,
  encodeFriendship,
  makeBlockDocumentId,
  makeConversationLockId,
  makeFriendshipDocumentId,
} from "./social-documents.js";

const BLOCKS_COLLECTION = "blocks";
const FRIENDSHIPS_COLLECTION = "friendships";
const CONVERSATIONS_COLLECTION = "conversations";
const CONVERSATION_FRIENDSHIPS_COLLECTION = "conversation_friendships";

export type SocialTransactionsFirestoreClient<TDocRef = DocumentReference> = {
  collection(name: string): {
    doc(id: string): TDocRef;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreSocialSnapshotLike>;
      set(ref: TDocRef, data: FirestoreSocialWriteRecord): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type AtomicFriendshipOutcome =
  | {
      ok: true;
      createdFriendship: boolean;
      friendship: FriendshipRecord;
      createdConversation: boolean;
      conversation: ConversationRecord;
    }
  | { ok: false; reason: "PAIR_BLOCKED" };

export type AtomicBlockOutcome = {
  createdBlock: boolean;
  block: BlockRecord;
  removedFriendship: FriendshipRecord | null;
};

export function createFirestoreSocialTransactions<TDocRef>(
  db: SocialTransactionsFirestoreClient<TDocRef>,
) {
  return {
    async createFriendshipAndConversation(params: {
      userA: string;
      userB: string;
      createdAt: string;
    }): Promise<AtomicFriendshipOutcome> {
      const friendshipDocId = makeFriendshipDocumentId(params.userA, params.userB);
      const pair = toCanonicalUserPair(params.userA, params.userB);
      const conversationId = buildConversationId(pair.pairId);
      const lockId = makeConversationLockId(pair.pairId);
      const blockDocABId = makeBlockDocumentId(pair.userLow, pair.userHigh);
      const blockDocBAId = makeBlockDocumentId(pair.userHigh, pair.userLow);

      const newFriendship: FriendshipRecord = {
        id: pair.pairId,
        userLow: pair.userLow,
        userHigh: pair.userHigh,
        createdAt: params.createdAt,
        removedAt: null,
      };

      const newConversation: ConversationRecord = {
        id: conversationId,
        friendshipId: pair.pairId,
        userLow: pair.userLow,
        userHigh: pair.userHigh,
        createdAt: params.createdAt,
        lastMessageAt: null,
      };

      const encodedFriendship = encodeFriendship(newFriendship);
      const encodedConversation = encodeConversation(newConversation);

      return withFirestoreBoundary(() => {
        const blockABRef = db.collection(BLOCKS_COLLECTION).doc(blockDocABId);
        const blockBARef = db.collection(BLOCKS_COLLECTION).doc(blockDocBAId);
        const friendshipRef = db.collection(FRIENDSHIPS_COLLECTION).doc(friendshipDocId);
        const convRef = db.collection(CONVERSATIONS_COLLECTION).doc(conversationId);
        const lockRef = db.collection(CONVERSATION_FRIENDSHIPS_COLLECTION).doc(lockId);

        return db.runTransaction(async (transaction): Promise<AtomicFriendshipOutcome> => {
          const [blockABSnap, blockBASnap, friendshipSnap, convSnap, lockSnap] = await Promise.all([
            transaction.get(blockABRef),
            transaction.get(blockBARef),
            transaction.get(friendshipRef),
            transaction.get(convRef),
            transaction.get(lockRef),
          ]);

          if (decodeBlock(blockABSnap) !== null || decodeBlock(blockBASnap) !== null) {
            return { ok: false, reason: "PAIR_BLOCKED" };
          }

          const existingFriendship = decodeFriendship(friendshipSnap);
          const existingConversation = decodeConversation(convSnap);
          const lockedConversationId = decodeConversationLock(lockSnap);

          const lockedConversation =
            existingConversation === null && lockedConversationId !== null
              ? decodeConversation(
                  await transaction.get(
                    db.collection(CONVERSATIONS_COLLECTION).doc(lockedConversationId),
                  ),
                )
              : null;

          const activeFriendship =
            existingFriendship !== null && existingFriendship.removedAt === null
              ? existingFriendship
              : null;

          const resolvedConversation = existingConversation ?? lockedConversation;

          if (activeFriendship === null) {
            transaction.set(friendshipRef, encodedFriendship);
          }

          if (resolvedConversation === null) {
            transaction.set(convRef, encodedConversation);
            transaction.set(lockRef, { conversation_id: conversationId });
          }

          return {
            ok: true,
            createdFriendship: activeFriendship === null,
            friendship: activeFriendship ?? newFriendship,
            createdConversation: resolvedConversation === null,
            conversation: resolvedConversation ?? newConversation,
          };
        });
      });
    },

    async blockAndRemoveFriendship(params: {
      blockerId: string;
      blockedId: string;
      createdAt: string;
    }): Promise<AtomicBlockOutcome> {
      const blockDocId = makeBlockDocumentId(params.blockerId, params.blockedId);
      const friendshipDocId = makeFriendshipDocumentId(params.blockerId, params.blockedId);

      const newBlock: BlockRecord = {
        blockerId: params.blockerId,
        blockedId: params.blockedId,
        createdAt: params.createdAt,
      };

      const encodedBlock = encodeBlock(newBlock);

      return withFirestoreBoundary(() => {
        const blockRef = db.collection(BLOCKS_COLLECTION).doc(blockDocId);
        const friendshipRef = db.collection(FRIENDSHIPS_COLLECTION).doc(friendshipDocId);

        return db.runTransaction(async (transaction): Promise<AtomicBlockOutcome> => {
          const [blockSnap, friendshipSnap] = await Promise.all([
            transaction.get(blockRef),
            transaction.get(friendshipRef),
          ]);

          const existingBlock = decodeBlock(blockSnap);
          const existingFriendship = decodeFriendship(friendshipSnap);

          const activeFriendship =
            existingFriendship !== null && existingFriendship.removedAt === null
              ? existingFriendship
              : null;

          let removedFriendship: FriendshipRecord | null = null;

          if (existingBlock === null) {
            transaction.set(blockRef, encodedBlock);
          }

          if (activeFriendship !== null) {
            removedFriendship = {
              ...activeFriendship,
              removedAt: params.createdAt,
            };
            transaction.set(friendshipRef, encodeFriendship(removedFriendship));
          }

          return {
            createdBlock: existingBlock === null,
            block: existingBlock ?? newBlock,
            removedFriendship,
          };
        });
      });
    },
  };
}
