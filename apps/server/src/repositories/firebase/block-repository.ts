import type { BlockRecord } from "../../domain/social.js";
import type { BlockFirestoreClient, BlockFirestoreQueryLike } from "../../types/firebase.js";
import type { BlockCreateResult, BlockRepository } from "../block-repository.js";
import { validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import { decodeBlock, encodeBlock, makeBlockDocumentId } from "./social-documents.js";

const BLOCKS_COLLECTION = "blocks";

export type { BlockFirestoreClient, BlockFirestoreQueryLike } from "../../types/firebase.js";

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

    async blockedPeerIds(rawUserId: string, peerIds: readonly string[]): Promise<string[]> {
      const userId = validateUserId(rawUserId);
      const candidates = [...new Set(peerIds)].filter((peerId) => peerId !== userId);

      if (candidates.length === 0) {
        return [];
      }

      const candidateSet = new Set(candidates);

      return withFirestoreBoundary(async () => {
        const collection = db.collection(BLOCKS_COLLECTION);

        const [outgoing, incoming] = await Promise.all([
          collection.where("blocker_id", "==", userId).get(),
          collection.where("blocked_id", "==", userId).get(),
        ]);

        const blocked = new Set<string>();

        for (const doc of [...outgoing.docs, ...incoming.docs]) {
          const decoded = decodeBlock(doc);

          if (decoded === null) {
            continue;
          }

          const peerId = decoded.blockerId === userId ? decoded.blockedId : decoded.blockerId;

          if (candidateSet.has(peerId)) {
            blocked.add(peerId);
          }
        }

        return candidates.filter((peerId) => blocked.has(peerId));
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
