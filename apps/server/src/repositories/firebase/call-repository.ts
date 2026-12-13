import { FieldPath } from "firebase-admin/firestore";
import * as v from "valibot";
import { isActiveCall, isCallParticipant } from "../../domain/call.js";
import { appError } from "../../lib/app-error.js";
import { FirestoreCallTransitionSchema } from "../../schemas/firestore-call.schema.js";
import type { CallEndReason, DirectCallRecord } from "../../types/domain.js";
import type {
  CallFirestoreClient,
  CallFirestoreRefLike,
  CallFirestoreTransaction,
} from "../../types/firebase-call.js";
import type {
  CallRepository,
  TransitionCallRepoParams,
  TransitionCallRepoResult,
} from "../call-repository.js";
import {
  decodeCall,
  decodeCallPointer,
  encodeCall,
  validateCallId,
  validateCallTime,
  validateCallUserId,
} from "./call-documents.js";
import { withFirestoreBoundary } from "./firestore-boundary.js";
import { decodeBlock, makeBlockDocumentId } from "./social-documents.js";

export type {
  CallFirestoreClient,
  CallFirestoreRefLike,
  CallFirestoreTransaction,
} from "../../types/firebase-call.js";

export function createFirestoreCallRepository<TRef extends CallFirestoreRefLike>(
  db: CallFirestoreClient<TRef>,
): CallRepository {
  const callRef = (id: string) => db.doc(`calls/${id}`);
  const pointerRef = (id: string) => db.doc(`active_call_users/${id}`);

  async function assertNotBlocked(
    transaction: CallFirestoreTransaction<TRef>,
    callerId: string,
    calleeId: string,
  ): Promise<void> {
    const snapshots = await transaction.getAll(
      db.doc(`blocks/${makeBlockDocumentId(callerId, calleeId)}`),
      db.doc(`blocks/${makeBlockDocumentId(calleeId, callerId)}`),
    );

    if (snapshots.some((snapshot) => decodeBlock(snapshot) !== null)) {
      throw appError(403, "PAIR_BLOCKED", "Không thể gọi giữa hai người dùng này.");
    }
  }

  async function readActive(transaction: CallFirestoreTransaction<TRef>, userId: string) {
    const pointerId = decodeCallPointer(await transaction.get(pointerRef(userId)));
    const found = pointerId === null ? null : decodeCall(await transaction.get(callRef(pointerId)));

    return {
      pointerId,
      active:
        found !== null && isActiveCall(found) && isCallParticipant(found, userId) ? found : null,
    };
  }

  async function saveTransition(
    transaction: CallFirestoreTransaction<TRef>,
    existing: DirectCallRecord,
    params: TransitionCallRepoParams,
  ): Promise<TransitionCallRepoResult> {
    if (!params.expectedStates.includes(existing.state)) {
      return { ok: false, reason: "INVALID_STATE" };
    }

    const updated: DirectCallRecord = {
      ...existing,
      state: params.nextState,
      acceptedAt: params.acceptedAt !== undefined ? params.acceptedAt : existing.acceptedAt,
      endedAt: params.endedAt !== undefined ? params.endedAt : existing.endedAt,
      endedBy: params.endedBy !== undefined ? params.endedBy : existing.endedBy,
      endReason: params.endReason !== undefined ? params.endReason : existing.endReason,
    };

    const encoded = encodeCall(updated);

    if (isActiveCall(updated)) {
      await assertNotBlocked(transaction, updated.callerId, updated.calleeId);
    }

    const [caller, callee] = await Promise.all([
      readActive(transaction, existing.callerId),
      readActive(transaction, existing.calleeId),
    ]);

    if (
      isActiveCall(updated) &&
      ((caller.active !== null && caller.active.id !== existing.id) ||
        (callee.active !== null && callee.active.id !== existing.id))
    ) {
      return { ok: false, reason: "INVALID_STATE" };
    }

    transaction.set(callRef(existing.id), encoded);

    if (isActiveCall(updated)) {
      transaction.set(pointerRef(existing.callerId), { call_id: existing.id });
      transaction.set(pointerRef(existing.calleeId), { call_id: existing.id });
    } else {
      if (caller.pointerId === existing.id) {
        transaction.delete(pointerRef(existing.callerId));
      }

      if (callee.pointerId === existing.id) {
        transaction.delete(pointerRef(existing.calleeId));
      }
    }

    return { ok: true, call: updated };
  }

  return {
    async findById(rawId) {
      const id = validateCallId(rawId);

      return withFirestoreBoundary(async () => {
        const snapshots = await db.getAll(callRef(id));
        const snapshot = snapshots[0];

        return snapshot === undefined ? null : decodeCall(snapshot);
      });
    },
    async findActiveByUserId(rawUserId) {
      const userId = validateCallUserId(rawUserId);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction) => (await readActive(transaction, userId)).active),
      );
    },
    async listRingingExpiredBefore(rawNow) {
      const now = validateCallTime(rawNow);

      return withFirestoreBoundary(async () => {
        const snapshot = await db
          .collection("calls")
          .where("state", "==", "ringing")
          .where("ring_deadline_at", "<=", now)
          .orderBy("ring_deadline_at", "asc")
          .orderBy(FieldPath.documentId(), "asc")
          .get();

        return snapshot.docs
          .flatMap((doc) => {
            const call = decodeCall(doc);

            return call === null ? [] : [call];
          })
          .toSorted(
            (a, b) => a.ringExpiresAt.localeCompare(b.ringExpiresAt) || a.id.localeCompare(b.id),
          );
      });
    },
    async create(call) {
      const encoded = encodeCall(call);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction) => {
          if (decodeCall(await transaction.get(callRef(call.id))) !== null) {
            return { ok: false, reason: "ALREADY_EXISTS" };
          }

          if (isActiveCall(call)) {
            await assertNotBlocked(transaction, call.callerId, call.calleeId);
          }

          const [caller, callee] = await Promise.all([
            readActive(transaction, call.callerId),
            readActive(transaction, call.calleeId),
          ]);

          if (caller.active !== null) {
            return { ok: false, reason: "CALLER_BUSY" };
          }

          if (callee.active !== null) {
            return { ok: false, reason: "CALLEE_BUSY" };
          }

          transaction.set(callRef(call.id), encoded);

          if (isActiveCall(call)) {
            transaction.set(pointerRef(call.callerId), { call_id: call.id });
            transaction.set(pointerRef(call.calleeId), { call_id: call.id });
          }

          return { ok: true, call: { ...call } };
        }),
      );
    },
    async transitionState(params) {
      const parsed = v.safeParse(FirestoreCallTransitionSchema, params);

      if (!parsed.success) {
        throw appError(400, "INVALID_CALL_TRANSITION", "Dữ liệu cập nhật cuộc gọi không hợp lệ.");
      }

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction) => {
          const existing = decodeCall(await transaction.get(callRef(parsed.output.callId)));

          return existing === null
            ? { ok: false, reason: "CALL_NOT_FOUND" }
            : saveTransition(transaction, existing, parsed.output);
        }),
      );
    },
    async endActiveBetweenUsers(
      rawUserA,
      rawUserB,
      rawEndedBy,
      endReason: Extract<CallEndReason, "blocked" | "unfriended">,
      rawEndedAt,
    ) {
      const userA = validateCallUserId(rawUserA);
      const userB = validateCallUserId(rawUserB);
      const endedBy = validateCallUserId(rawEndedBy);
      const endedAt = validateCallTime(rawEndedAt);

      if (
        userA === userB ||
        (endedBy !== userA && endedBy !== userB) ||
        (endReason !== "blocked" && endReason !== "unfriended")
      ) {
        throw appError(400, "INVALID_CALL_DATA", "Dữ liệu kết thúc cuộc gọi không hợp lệ.");
      }

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction) => {
          const [left, right] = await Promise.all([
            readActive(transaction, userA),
            readActive(transaction, userB),
          ]);

          const existing = [left.active, right.active].find(
            (candidate) =>
              candidate !== null &&
              isCallParticipant(candidate, userA) &&
              isCallParticipant(candidate, userB),
          );

          if (existing == null) {
            return null;
          }

          const result = await saveTransition(transaction, existing, {
            callId: existing.id,
            expectedStates: ["ringing", "accepted"],
            nextState: "ended",
            endedAt,
            endedBy,
            endReason,
          });

          return result.ok ? result.call : null;
        }),
      );
    },
  };
}
