import * as v from "valibot";
import { appError } from "../../lib/app-error.js";
import {
  FirestoreActiveCallPointerSchema,
  FirestoreCallDocumentSchema,
  FirestoreCallTimeSchema,
  type FirestoreCallDocument,
} from "../../schemas/firestore-call.schema.js";
import { FirestoreSocialIdSchema } from "../../schemas/firestore-social.schema.js";
import type { DirectCallRecord } from "../../types/domain.js";
import type { FirestoreDocumentSnapshotLike } from "../../types/firebase.js";

export function validateCallId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_CALL_ID", "Mã cuộc gọi không hợp lệ.");
  }

  return parsed.output;
}

export function validateCallUserId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_USER_ID", "Mã người dùng không hợp lệ.");
  }

  return parsed.output;
}

export function validateCallTime(at: string): string {
  const parsed = v.safeParse(FirestoreCallTimeSchema, at);

  if (!parsed.success) {
    throw appError(400, "INVALID_CALL_TIME", "Thời gian cuộc gọi không hợp lệ.");
  }

  return new Date(parsed.output).toISOString();
}

export function callRingDeadline(rawExpiry: string): string {
  const milliseconds = Date.parse(rawExpiry);

  return Number.isNaN(milliseconds)
    ? "0001-01-01T00:00:00.000Z"
    : new Date(milliseconds).toISOString();
}

export function encodeCall(call: DirectCallRecord): FirestoreCallDocument {
  validateCallId(call.id);

  const parsed = v.safeParse(FirestoreCallDocumentSchema, {
    caller_id: call.callerId,
    callee_id: call.calleeId,
    state: call.state,
    created_at: call.createdAt,
    ring_expires_at: call.ringExpiresAt,
    ring_deadline_at: callRingDeadline(call.ringExpiresAt),
    accepted_at: call.acceptedAt,
    ended_at: call.endedAt,
    ended_by: call.endedBy,
    end_reason: call.endReason,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_CALL_DATA", "Dữ liệu cuộc gọi không hợp lệ.");
  }

  return parsed.output;
}

export function decodeCall(snapshot: FirestoreDocumentSnapshotLike): DirectCallRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const id = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsed = v.safeParse(FirestoreCallDocumentSchema, snapshot.data());

  if (
    !id.success ||
    !parsed.success ||
    parsed.output.ring_deadline_at !== callRingDeadline(parsed.output.ring_expires_at)
  ) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu cuộc gọi.");
  }

  const doc = parsed.output;

  return {
    id: id.output,
    callerId: doc.caller_id,
    calleeId: doc.callee_id,
    state: doc.state,
    createdAt: doc.created_at,
    ringExpiresAt: doc.ring_expires_at,
    acceptedAt: doc.accepted_at,
    endedAt: doc.ended_at,
    endedBy: doc.ended_by,
    endReason: doc.end_reason,
  };
}

export function decodeCallPointer(snapshot: FirestoreDocumentSnapshotLike): string | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreActiveCallPointerSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc trạng thái cuộc gọi.");
  }

  return parsed.output.call_id;
}
