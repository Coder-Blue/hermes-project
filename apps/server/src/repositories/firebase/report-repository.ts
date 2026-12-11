import type { DocumentReference, Query } from "firebase-admin/firestore";
import type { ReportRecord } from "../../domain/social.js";
import type { FirestoreReportDocument } from "../../schemas/firestore-social.schema.js";
import type { ReportRepository } from "../report-repository.js";
import { validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import {
  type FirestoreSocialSnapshotLike,
  decodeReport,
  encodeReport,
  validateReportId,
} from "./social-documents.js";

const REPORTS_COLLECTION = "reports";

export type ReportFirestoreDocRefLike = {
  get(): Promise<FirestoreSocialSnapshotLike>;
};

export type ReportFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreSocialSnapshotLike[] }>;
};

export type ReportFirestoreClient<
  TDocRef extends ReportFirestoreDocRefLike = DocumentReference,
  TQuery extends ReportFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "reporter_id", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreSocialSnapshotLike>;
      set(ref: TDocRef, data: FirestoreReportDocument): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export function createFirestoreReportRepository<
  TDocRef extends ReportFirestoreDocRefLike,
  TQuery extends ReportFirestoreQueryLike,
>(db: ReportFirestoreClient<TDocRef, TQuery>): ReportRepository {
  return {
    async create(report: ReportRecord): Promise<void> {
      const reportId = validateReportId(report.id);
      const encoded = encodeReport(report);

      await withFirestoreBoundary(() => {
        const ref = db.collection(REPORTS_COLLECTION).doc(reportId);

        return db.runTransaction(async (transaction): Promise<void> => {
          const existing = decodeReport(await transaction.get(ref));

          if (existing === null) {
            transaction.set(ref, encoded);
          }
        });
      });
    },

    async findById(rawId: string): Promise<ReportRecord | null> {
      const reportId = validateReportId(rawId);

      return withFirestoreBoundary(async () =>
        decodeReport(await db.collection(REPORTS_COLLECTION).doc(reportId).get()),
      );
    },

    async listByReporterId(rawReporterId: string): Promise<ReportRecord[]> {
      const reporterId = validateUserId(rawReporterId);

      return withFirestoreBoundary(async () => {
        const snapshot = await db
          .collection(REPORTS_COLLECTION)
          .where("reporter_id", "==", reporterId)
          .get();

        const records = snapshot.docs.flatMap((doc) => {
          const decoded = decodeReport(doc);

          return decoded === null ? [] : [decoded];
        });

        return records.toSorted(
          (left, right) =>
            left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
        );
      });
    },
  };
}
