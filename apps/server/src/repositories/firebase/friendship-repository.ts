import type { DocumentReference, Query } from "firebase-admin/firestore";
import { type FriendshipRecord, toCanonicalUserPair } from "../../domain/social.js";
import type { FirestoreFriendshipDocument } from "../../schemas/firestore-social.schema.js";
import type { CreateFriendshipResult, FriendshipRepository } from "../friendship-repository.js";
import { validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import {
  type FirestoreSocialSnapshotLike,
  decodeFriendship,
  encodeFriendship,
  makeFriendshipDocumentId,
} from "./social-documents.js";

const FRIENDSHIPS_COLLECTION = "friendships";

export type FriendshipFirestoreDocRefLike = {
  get(): Promise<FirestoreSocialSnapshotLike>;
};

export type FriendshipFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreSocialSnapshotLike[] }>;
};

export type FriendshipFirestoreClient<
  TDocRef extends FriendshipFirestoreDocRefLike = DocumentReference,
  TQuery extends FriendshipFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "user_low" | "user_high", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreSocialSnapshotLike>;
      set(ref: TDocRef, data: FirestoreFriendshipDocument): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export function createFirestoreFriendshipRepository<
  TDocRef extends FriendshipFirestoreDocRefLike,
  TQuery extends FriendshipFirestoreQueryLike,
>(db: FriendshipFirestoreClient<TDocRef, TQuery>): FriendshipRepository {
  return {
    async findByUsers(userA: string, userB: string): Promise<FriendshipRecord | null> {
      const docId = makeFriendshipDocumentId(userA, userB);

      return withFirestoreBoundary(async () => {
        const snap = await db.collection(FRIENDSHIPS_COLLECTION).doc(docId).get();
        const decoded = decodeFriendship(snap);

        if (decoded === null || decoded.removedAt !== null) {
          return null;
        }

        return decoded;
      });
    },

    async listByUserId(rawUserId: string): Promise<FriendshipRecord[]> {
      const userId = validateUserId(rawUserId);

      return withFirestoreBoundary(async () => {
        const collection = db.collection(FRIENDSHIPS_COLLECTION);

        const [lowSnap, highSnap] = await Promise.all([
          collection.where("user_low", "==", userId).get(),
          collection.where("user_high", "==", userId).get(),
        ]);

        const byId = new Map<string, FriendshipRecord>();

        for (const doc of [...lowSnap.docs, ...highSnap.docs]) {
          const decoded = decodeFriendship(doc);

          if (decoded !== null && decoded.removedAt === null) {
            byId.set(decoded.id, decoded);
          }
        }

        return [...byId.values()].toSorted(
          (left, right) =>
            left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
        );
      });
    },

    async createIfAbsent(friendship: FriendshipRecord): Promise<CreateFriendshipResult> {
      const docId = makeFriendshipDocumentId(friendship.userLow, friendship.userHigh);
      const pair = toCanonicalUserPair(friendship.userLow, friendship.userHigh);

      const normalized: FriendshipRecord = {
        id: pair.pairId,
        userLow: pair.userLow,
        userHigh: pair.userHigh,
        createdAt: friendship.createdAt,
        removedAt: null,
      };

      const encoded = encodeFriendship(normalized);

      return withFirestoreBoundary(() => {
        const ref = db.collection(FRIENDSHIPS_COLLECTION).doc(docId);

        return db.runTransaction(async (transaction): Promise<CreateFriendshipResult> => {
          const existing = decodeFriendship(await transaction.get(ref));

          if (existing !== null && existing.removedAt === null) {
            return { created: false, friendship: existing };
          }

          transaction.set(ref, encoded);

          return { created: true, friendship: normalized };
        });
      });
    },

    async removeBetweenUsers(
      userA: string,
      userB: string,
      removedAt: string,
    ): Promise<FriendshipRecord | null> {
      const docId = makeFriendshipDocumentId(userA, userB);

      return withFirestoreBoundary(() => {
        const ref = db.collection(FRIENDSHIPS_COLLECTION).doc(docId);

        return db.runTransaction(async (transaction): Promise<FriendshipRecord | null> => {
          const existing = decodeFriendship(await transaction.get(ref));

          if (existing === null || existing.removedAt !== null) {
            return null;
          }

          const updated: FriendshipRecord = { ...existing, removedAt };
          const encoded = encodeFriendship(updated);
          transaction.set(ref, encoded);

          return updated;
        });
      });
    },
  };
}
