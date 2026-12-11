import type { DocumentReference } from "firebase-admin/firestore";
import { DEFAULT_DECISION_WINDOW_SECONDS } from "../../domain/decision.js";
import { type SparkSession, endSparkSession } from "../../domain/matching.js";
import { isSparkBetweenUsers } from "../../domain/social.js";
import { appError } from "../../lib/app-error.js";
import type { CreateSparkResult, SparkRepository } from "../spark-repository.js";
import { validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import {
  type FirestoreDocumentSnapshotLike,
  type FirestoreSparkWriteRecord,
  decodeActiveSparkPointer,
  decodeSparkSession,
  encodeSparkSession,
  validateDecisionWindowSeconds,
  validateSparkId,
} from "./spark-documents.js";

const SPARK_SESSIONS_COLLECTION = "spark_sessions";
const SPARK_ACTIVE_USERS_COLLECTION = "spark_active_users";

export type SparkFirestoreDocRefLike = {
  get(): Promise<FirestoreDocumentSnapshotLike>;
};

export type SparkFirestoreClient<TDocRef extends SparkFirestoreDocRefLike = DocumentReference> = {
  collection(name: string): {
    doc(id: string): TDocRef;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(ref: TDocRef, data: FirestoreSparkWriteRecord): void;
      delete(ref: TDocRef): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type FirestoreSparkRepositoryOptions = {
  decisionWindowSeconds?: number | undefined;
};

function isLiveSpark(session: SparkSession): boolean {
  return session.state === "matched" || session.state === "active";
}

function isUserInLiveSpark(session: SparkSession | null, userId: string): boolean {
  return (
    session !== null &&
    isLiveSpark(session) &&
    (session.userA === userId || session.userB === userId)
  );
}

export function createFirestoreSparkRepository<TDocRef extends SparkFirestoreDocRefLike>(
  db: SparkFirestoreClient<TDocRef>,
  options: FirestoreSparkRepositoryOptions = {},
): SparkRepository {
  const decisionWindowSeconds = validateDecisionWindowSeconds(
    options.decisionWindowSeconds ?? DEFAULT_DECISION_WINDOW_SECONDS,
  );

  function sessionDoc(id: string): TDocRef {
    return db.collection(SPARK_SESSIONS_COLLECTION).doc(id);
  }

  function activePointerDoc(userId: string): TDocRef {
    return db.collection(SPARK_ACTIVE_USERS_COLLECTION).doc(userId);
  }

  return {
    async findById(rawId: string): Promise<SparkSession | null> {
      const sparkId = validateSparkId(rawId);

      return withFirestoreBoundary(async () => decodeSparkSession(await sessionDoc(sparkId).get()));
    },

    async findActiveByUserId(rawUserId: string): Promise<SparkSession | null> {
      const userId = validateUserId(rawUserId);

      return withFirestoreBoundary(async () => {
        const activeSparkId = decodeActiveSparkPointer(await activePointerDoc(userId).get());

        if (activeSparkId === null) {
          return null;
        }

        const session = decodeSparkSession(await sessionDoc(activeSparkId).get());

        if (session === null || !isLiveSpark(session)) {
          return null;
        }

        if (session.userA !== userId && session.userB !== userId) {
          return null;
        }

        return session;
      });
    },

    async create(session: SparkSession): Promise<CreateSparkResult> {
      const sparkId = validateSparkId(session.id);
      const userA = validateUserId(session.userA);
      const userB = validateUserId(session.userB);
      const encoded = encodeSparkSession(session, decisionWindowSeconds);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<CreateSparkResult> => {
          const targetRef = sessionDoc(sparkId);
          const pointerARef = activePointerDoc(userA);
          const pointerBRef = activePointerDoc(userB);

          const [targetSnap, pointerASnap, pointerBSnap] = await Promise.all([
            transaction.get(targetRef),
            transaction.get(pointerARef),
            transaction.get(pointerBRef),
          ]);

          if (targetSnap.exists) {
            return { ok: false, reason: "ALREADY_EXISTS" };
          }

          if (isLiveSpark(session)) {
            const activeSparkA = decodeActiveSparkPointer(pointerASnap);
            const activeSparkB = decodeActiveSparkPointer(pointerBSnap);

            const referencedIds = [
              ...new Set(
                [activeSparkA, activeSparkB].flatMap((id) =>
                  id === null || id === sparkId ? [] : [id],
                ),
              ),
            ];

            const referencedEntries = await Promise.all(
              referencedIds.map(async (id) => {
                const decoded = decodeSparkSession(await transaction.get(sessionDoc(id)));

                return [id, decoded] as const;
              }),
            );

            const referencedById = new Map<string, SparkSession | null>(referencedEntries);

            if (
              (activeSparkA !== null &&
                activeSparkA !== sparkId &&
                isUserInLiveSpark(referencedById.get(activeSparkA) ?? null, userA)) ||
              (activeSparkB !== null &&
                activeSparkB !== sparkId &&
                isUserInLiveSpark(referencedById.get(activeSparkB) ?? null, userB))
            ) {
              return { ok: false, reason: "SPARK_ALREADY_ACTIVE" };
            }

            transaction.set(targetRef, encoded);
            transaction.set(pointerARef, { spark_id: sparkId });
            transaction.set(pointerBRef, { spark_id: sparkId });

            return { ok: true };
          }

          transaction.set(targetRef, encoded);

          return { ok: true };
        }),
      );
    },

    async save(session: SparkSession): Promise<void> {
      const sparkId = validateSparkId(session.id);
      const userA = validateUserId(session.userA);
      const userB = validateUserId(session.userB);
      const encoded = encodeSparkSession(session, decisionWindowSeconds);

      await withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<void> => {
          const targetRef = sessionDoc(sparkId);
          const pointerARef = activePointerDoc(userA);
          const pointerBRef = activePointerDoc(userB);

          const [targetSnap, pointerASnap, pointerBSnap] = await Promise.all([
            transaction.get(targetRef),
            transaction.get(pointerARef),
            transaction.get(pointerBRef),
          ]);

          const existing = decodeSparkSession(targetSnap);

          if (existing !== null) {
            if (existing.userA !== userA || existing.userB !== userB) {
              throw appError(
                409,
                "SPARK_PARTICIPANTS_IMMUTABLE",
                "Không thể thay đổi người tham gia phiên kết nối.",
              );
            }

            if (!isLiveSpark(existing)) {
              return;
            }
          }

          const activeSparkA = decodeActiveSparkPointer(pointerASnap);
          const activeSparkB = decodeActiveSparkPointer(pointerBSnap);

          if (isLiveSpark(session)) {
            const referencedIds = [
              ...new Set(
                [activeSparkA, activeSparkB].flatMap((id) =>
                  id === null || id === sparkId ? [] : [id],
                ),
              ),
            ];

            const referencedEntries = await Promise.all(
              referencedIds.map(async (id) => {
                const decoded = decodeSparkSession(await transaction.get(sessionDoc(id)));

                return [id, decoded] as const;
              }),
            );

            const referencedById = new Map<string, SparkSession | null>(referencedEntries);

            if (
              (activeSparkA !== null &&
                activeSparkA !== sparkId &&
                isUserInLiveSpark(referencedById.get(activeSparkA) ?? null, userA)) ||
              (activeSparkB !== null &&
                activeSparkB !== sparkId &&
                isUserInLiveSpark(referencedById.get(activeSparkB) ?? null, userB))
            ) {
              throw appError(
                409,
                "SPARK_ALREADY_ACTIVE",
                "Người dùng đang tham gia phiên kết nối khác.",
              );
            }

            transaction.set(targetRef, encoded);
            transaction.set(pointerARef, { spark_id: sparkId });
            transaction.set(pointerBRef, { spark_id: sparkId });

            return;
          }

          transaction.set(targetRef, encoded);

          if (activeSparkA === sparkId) {
            transaction.delete(pointerARef);
          }

          if (activeSparkB === sparkId) {
            transaction.delete(pointerBRef);
          }
        }),
      );
    },

    async endActiveBetweenUsers(
      rawUserA: string,
      rawUserB: string,
      rawEndedBy: string,
      endReason: string,
      endedAt: string,
    ): Promise<SparkSession | null> {
      const userA = validateUserId(rawUserA);
      const userB = validateUserId(rawUserB);
      const endedBy = validateUserId(rawEndedBy);

      if (userA === userB) {
        return null;
      }

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<SparkSession | null> => {
          const pointerARef = activePointerDoc(userA);
          const pointerBRef = activePointerDoc(userB);

          const [pointerASnap, pointerBSnap] = await Promise.all([
            transaction.get(pointerARef),
            transaction.get(pointerBRef),
          ]);

          const activeIdA = decodeActiveSparkPointer(pointerASnap);
          const activeIdB = decodeActiveSparkPointer(pointerBSnap);

          const candidateIds = [
            ...new Set([activeIdA, activeIdB].flatMap((id) => (id === null ? [] : [id]))),
          ];

          for (const candidateId of candidateIds) {
            const candidateRef = sessionDoc(candidateId);
            const existing = decodeSparkSession(await transaction.get(candidateRef));

            if (
              existing !== null &&
              isLiveSpark(existing) &&
              isSparkBetweenUsers(existing, userA, userB)
            ) {
              const ended = endSparkSession(existing, endedBy, endReason, endedAt);
              const encodedEnded = encodeSparkSession(ended, decisionWindowSeconds);

              transaction.set(candidateRef, encodedEnded);

              if (activeIdA === existing.id) {
                transaction.delete(pointerARef);
              }

              if (activeIdB === existing.id) {
                transaction.delete(pointerBRef);
              }

              return ended;
            }
          }

          return null;
        }),
      );
    },
  };
}
