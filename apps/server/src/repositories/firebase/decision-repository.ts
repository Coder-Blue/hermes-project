import type { DocumentReference, Query } from "firebase-admin/firestore";
import type { ConnectDecisionRecord } from "../../domain/decision.js";
import type { FirestoreDecisionDocument } from "../../schemas/firestore-spark.schema.js";
import type { DecisionRepository, SaveDecisionResult } from "../decision-repository.js";
import {
  type FirestoreDocumentSnapshotLike,
  validateUserId,
  withFirestoreBoundary,
} from "./firestore-boundary.js";
import {
  decodeDecision,
  encodeDecision,
  makeDecisionDocumentId,
  validateSparkId,
} from "./spark-documents.js";

const SPARK_DECISIONS_COLLECTION = "spark_decisions";

export type DecisionFirestoreClient<TDocRef = DocumentReference, TQuery = Query> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "spark_id", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get: {
        (ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
        (query: TQuery): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
      };
      set(ref: TDocRef, data: FirestoreDecisionDocument): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export function createFirestoreDecisionRepository<TDocRef, TQuery>(
  db: DecisionFirestoreClient<TDocRef, TQuery>,
): DecisionRepository {
  return {
    async findBySparkAndUser(
      rawSparkId: string,
      rawUserId: string,
    ): Promise<ConnectDecisionRecord | null> {
      const docId = makeDecisionDocumentId(rawSparkId, rawUserId);

      return withFirestoreBoundary(() => {
        const docRef = db.collection(SPARK_DECISIONS_COLLECTION).doc(docId);

        return db.runTransaction(async (transaction) =>
          decodeDecision(await transaction.get(docRef)),
        );
      });
    },

    async listBySparkId(rawSparkId: string): Promise<ConnectDecisionRecord[]> {
      const sparkId = validateSparkId(rawSparkId);

      return withFirestoreBoundary(() => {
        const query = db.collection(SPARK_DECISIONS_COLLECTION).where("spark_id", "==", sparkId);

        return db.runTransaction(async (transaction) => {
          const snapshot = await transaction.get(query);

          const decoded = snapshot.docs.flatMap((doc) => {
            const record = decodeDecision(doc);

            return record === null ? [] : [record];
          });

          return decoded.toSorted(
            (left, right) =>
              left.decidedAt.localeCompare(right.decidedAt) ||
              left.userId.localeCompare(right.userId),
          );
        });
      });
    },

    async saveOnce(record: ConnectDecisionRecord): Promise<SaveDecisionResult> {
      validateSparkId(record.sparkId);
      validateUserId(record.userId);
      const docId = makeDecisionDocumentId(record.sparkId, record.userId);
      const encoded = encodeDecision(record);

      return withFirestoreBoundary(() => {
        const docRef = db.collection(SPARK_DECISIONS_COLLECTION).doc(docId);

        return db.runTransaction(async (transaction): Promise<SaveDecisionResult> => {
          const existing = decodeDecision(await transaction.get(docRef));

          if (existing !== null) {
            if (existing.decision === record.decision) {
              return { ok: true, record: existing };
            }

            return { ok: false, existing };
          }

          transaction.set(docRef, encoded);

          return { ok: true, record: { ...record } };
        });
      });
    },
  };
}
