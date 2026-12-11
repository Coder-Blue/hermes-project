import type { DocumentSnapshot } from "firebase-admin/firestore";
import * as v from "valibot";
import type { ConnectDecisionRecord } from "../../domain/decision.js";
import type { SparkSession } from "../../domain/matching.js";
import { appError } from "../../lib/app-error.js";
import {
  DecisionWindowSecondsSchema,
  type FirestoreActiveSparkPointer,
  FirestoreActiveSparkPointerSchema,
  type FirestoreDecisionDocument,
  FirestoreDecisionDocumentSchema,
  type FirestoreSparkDocument,
  FirestoreSparkDocumentSchema,
  FirestoreSparkIdSchema,
} from "../../schemas/firestore-spark.schema.js";
import { validateUserId } from "./firestore-boundary.js";

export const DEFAULT_DECISION_WINDOW_SECONDS = 900;

export type FirestoreSparkWriteRecord =
  | FirestoreSparkDocument
  | FirestoreActiveSparkPointer
  | FirestoreDecisionDocument;

export type FirestoreDocumentSnapshotLike = Pick<DocumentSnapshot, "exists" | "id" | "data">;

export function validateSparkId(id: string): string {
  const parsed = v.safeParse(FirestoreSparkIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_SPARK_ID", "Mã phiên kết nối không hợp lệ.");
  }

  return parsed.output;
}

export function validateDecisionWindowSeconds(seconds: number): number {
  const parsed = v.safeParse(DecisionWindowSecondsSchema, seconds);

  if (!parsed.success) {
    throw appError(400, "INVALID_DECISION_WINDOW", "Thời hạn quyết định kết nối không hợp lệ.");
  }

  return parsed.output;
}

export function makeDecisionDocumentId(sparkId: string, userId: string): string {
  const validSparkId = validateSparkId(sparkId);
  const validUserId = validateUserId(userId);

  return `dec:${encodeURIComponent(validSparkId)}:${encodeURIComponent(validUserId)}`;
}

export function encodeSparkSession(
  session: SparkSession,
  decisionWindowSeconds: number,
): FirestoreSparkDocument {
  validateSparkId(session.id);
  const validWindowSeconds = validateDecisionWindowSeconds(decisionWindowSeconds);
  const endedAtMs = session.endedAt === null ? Number.NaN : Date.parse(session.endedAt);

  const decisionDeadlineAt =
    session.state === "ended" && Number.isFinite(endedAtMs)
      ? new Date(endedAtMs + validWindowSeconds * 1000).toISOString()
      : null;

  const parsed = v.safeParse(FirestoreSparkDocumentSchema, {
    user_a: session.userA,
    user_b: session.userB,
    date_mode: session.dateMode,
    state: session.state,
    created_at: session.createdAt,
    ended_at: session.endedAt,
    ended_by: session.endedBy,
    end_reason: session.endReason,
    decision_deadline_at: decisionDeadlineAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_SPARK_DATA", "Dữ liệu phiên kết nối không hợp lệ.");
  }

  return parsed.output;
}

export function decodeSparkSession(snapshot: FirestoreDocumentSnapshotLike): SparkSession | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsedId = v.safeParse(FirestoreSparkIdSchema, snapshot.id);
  const parsedDoc = v.safeParse(FirestoreSparkDocumentSchema, snapshot.data());

  if (!parsedId.success || !parsedDoc.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu phiên kết nối.");
  }

  const doc = parsedDoc.output;

  return {
    id: parsedId.output,
    userA: doc.user_a,
    userB: doc.user_b,
    dateMode: doc.date_mode,
    state: doc.state,
    createdAt: doc.created_at,
    endedAt: doc.ended_at,
    endedBy: doc.ended_by,
    endReason: doc.end_reason,
  };
}

export function decodeActiveSparkPointer(snapshot: FirestoreDocumentSnapshotLike): string | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreActiveSparkPointerSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu phiên kết nối.");
  }

  return parsed.output.spark_id;
}

export function encodeDecision(record: ConnectDecisionRecord): FirestoreDecisionDocument {
  const parsed = v.safeParse(FirestoreDecisionDocumentSchema, {
    spark_id: record.sparkId,
    user_id: record.userId,
    decision: record.decision,
    decided_at: record.decidedAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_DECISION_DATA", "Dữ liệu quyết định kết nối không hợp lệ.");
  }

  return parsed.output;
}

export function decodeDecision(
  snapshot: FirestoreDocumentSnapshotLike,
): ConnectDecisionRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreDecisionDocumentSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu quyết định kết nối.");
  }

  const doc = parsed.output;
  const expectedId = makeDecisionDocumentId(doc.spark_id, doc.user_id);

  if (snapshot.id !== expectedId) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu quyết định kết nối.");
  }

  return {
    sparkId: doc.spark_id,
    userId: doc.user_id,
    decision: doc.decision,
    decidedAt: doc.decided_at,
  };
}
