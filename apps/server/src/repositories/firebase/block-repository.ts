import type { DocumentReference, Query } from "firebase-admin/firestore";
import type { BlockRecord } from "../../domain/social.js";
import type { FirestoreBlockDocument } from "../../schemas/firestore-social.schema.js";
import type { BlockCreateResult, BlockRepository } from "../block-repository.js";
import { validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import {
  type FirestoreSocialSnapshotLike,
  decodeBlock,
  encodeBlock,
  makeBlockDocumentId,
} from "./social-documents.js";

const BLOCKS_COLLECTION = "blocks";

export type BlockFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreSocialSnapshotLike[] }>;
};

export type BlockFirestoreClient<
  TDocRef = DocumentReference,
  TQuery extends BlockFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "blocker_id", opStr: "==", value: string): TQuery;
  };
  getAll(...refs: readonly TDocRef[]): Promise<readonly FirestoreSocialSnapshotLike[]>;
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreSocialSnapshotLike>;
      set(ref: TDocRef, data: FirestoreBlockDocument): void;
      delete(ref: TDocRef): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export function createFirestoreBlockRepository<TDocRef, TQuery extends BlockFirestoreQueryLike>(
  db: BlockFirestoreClient<TDocRef, TQuery>,
): BlockRepository {
  return {
    async isBlocked(rawUserA: string, rawUserB: string): Promise<boolean> {
      const userA = validateUserId(rawUserA);
      const userB = validateUserId(rawUserB);

      if (userA === userB) {
        return false;
      }

      const idAB = makeBlockDocumentId(userA, userB);
      const idBA = makeBlockDocumentId(userB, userA);

      return withFirestoreBoundary(async () => {
        const collection = db.collection(BLOCKS_COLLECTION);
        const snapshots = await db.getAll(collection.doc(idAB), collection.doc(idBA));

        return snapshots.some((snap) => decodeBlock(snap) !== null);
      });
    },

    async listBlockedByUser(rawBlockerId: string): Promise<BlockRecord[]> {
      const blockerId = validateUserId(rawBlockerId);

      return withFirestoreBoundary(async () => {
        const snapshot = await db
          .collection(BLOCKS_COLLECTION)
          .where("blocker_id", "==", blockerId)
          .get();

        const records = snapshot.docs.flatMap((doc) => {
          const decoded = decodeBlock(doc);

          return decoded === null ? [] : [decoded];
        });

        return records.toSorted(
          (left, right) =>
            left.createdAt.localeCompare(right.createdAt) ||
            left.blockedId.localeCompare(right.blockedId),
        );
      });
    },

    async block(record: BlockRecord): Promise<BlockCreateResult> {
      const docId = makeBlockDocumentId(record.blockerId, record.blockedId);
      const encoded = encodeBlock(record);

      return withFirestoreBoundary(() => {
        const ref = db.collection(BLOCKS_COLLECTION).doc(docId);

        return db.runTransaction(async (transaction): Promise<BlockCreateResult> => {
          const existing = decodeBlock(await transaction.get(ref));

          if (existing !== null) {
            return { created: false, record: existing };
          }

          transaction.set(ref, encoded);

          return { created: true, record: { ...record } };
        });
      });
    },

    async unblock(blockerId: string, blockedId: string): Promise<boolean> {
      const docId = makeBlockDocumentId(blockerId, blockedId);

      return withFirestoreBoundary(() => {
        const ref = db.collection(BLOCKS_COLLECTION).doc(docId);

        return db.runTransaction(async (transaction): Promise<boolean> => {
          const existing = decodeBlock(await transaction.get(ref));

          if (existing === null) {
            return false;
          }

          transaction.delete(ref);

          return true;
        });
      });
    },
  };
}
