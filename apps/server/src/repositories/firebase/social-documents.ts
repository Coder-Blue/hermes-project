import type { DocumentSnapshot } from "firebase-admin/firestore";
import * as v from "valibot";
import {
  type BlockRecord,
  type ConversationRecord,
  type FriendshipRecord,
  type ReportRecord,
  toCanonicalUserPair,
} from "../../domain/social.js";
import { appError } from "../../lib/app-error.js";
import {
  type FirestoreBlockDocument,
  FirestoreBlockDocumentSchema,
  type FirestoreConversationDocument,
  FirestoreConversationDocumentSchema,
  type FirestoreConversationFriendshipLock,
  FirestoreConversationFriendshipLockSchema,
  type FirestoreFriendshipDocument,
  FirestoreFriendshipDocumentSchema,
  type FirestoreReportDocument,
  FirestoreReportDocumentSchema,
  FirestoreSocialIdSchema,
} from "../../schemas/firestore-social.schema.js";
import { validateUserId } from "./firestore-boundary.js";

export type FirestoreSocialWriteRecord =
  | FirestoreFriendshipDocument
  | FirestoreBlockDocument
  | FirestoreConversationDocument
  | FirestoreConversationFriendshipLock
  | FirestoreReportDocument;

export type FirestoreSocialSnapshotLike = Pick<DocumentSnapshot, "exists" | "id" | "data">;

export function validateConversationId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_CONVERSATION_ID", "Mã cuộc trò chuyện không hợp lệ.");
  }

  return parsed.output;
}

export function validateFriendshipId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_FRIENDSHIP_ID", "Mã kết bạn không hợp lệ.");
  }

  return parsed.output;
}

export function validateReportId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_REPORT_ID", "Mã báo cáo không hợp lệ.");
  }

  return parsed.output;
}

export function makeFriendshipDocumentId(userA: string, userB: string): string {
  const validA = validateUserId(userA);
  const validB = validateUserId(userB);

  if (validA === validB) {
    throw appError(400, "CANNOT_FRIEND_SELF", "Không thể kết bạn với chính mình.");
  }

  const pair = toCanonicalUserPair(validA, validB);

  return `fr:${encodeURIComponent(pair.userLow)}:${encodeURIComponent(pair.userHigh)}`;
}

export function makeBlockDocumentId(blockerId: string, blockedId: string): string {
  const validBlocker = validateUserId(blockerId);
  const validBlocked = validateUserId(blockedId);

  if (validBlocker === validBlocked) {
    throw appError(400, "CANNOT_BLOCK_SELF", "Không thể tự chặn chính mình.");
  }

  return `blk:${encodeURIComponent(validBlocker)}:${encodeURIComponent(validBlocked)}`;
}

export function makeConversationLockId(friendshipId: string): string {
  const validFriendshipId = validateFriendshipId(friendshipId);

  return `convlock:${encodeURIComponent(validFriendshipId)}`;
}

export function encodeFriendship(record: FriendshipRecord): FirestoreFriendshipDocument {
  const pair = toCanonicalUserPair(validateUserId(record.userLow), validateUserId(record.userHigh));

  const parsed = v.safeParse(FirestoreFriendshipDocumentSchema, {
    user_low: pair.userLow,
    user_high: pair.userHigh,
    created_at: record.createdAt,
    removed_at: record.removedAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_FRIENDSHIP_DATA", "Dữ liệu bạn bè không hợp lệ.");
  }

  return parsed.output;
}

export function decodeFriendship(snapshot: FirestoreSocialSnapshotLike): FriendshipRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreFriendshipDocumentSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu bạn bè.");
  }

  const doc = parsed.output;

  if (snapshot.id !== makeFriendshipDocumentId(doc.user_low, doc.user_high)) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu bạn bè.");
  }

  return {
    id: `${doc.user_low}:${doc.user_high}`,
    userLow: doc.user_low,
    userHigh: doc.user_high,
    createdAt: doc.created_at,
    removedAt: doc.removed_at,
  };
}

export function encodeBlock(record: BlockRecord): FirestoreBlockDocument {
  const parsed = v.safeParse(FirestoreBlockDocumentSchema, {
    blocker_id: record.blockerId,
    blocked_id: record.blockedId,
    created_at: record.createdAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_BLOCK_DATA", "Dữ liệu chặn người dùng không hợp lệ.");
  }

  return parsed.output;
}

export function decodeBlock(snapshot: FirestoreSocialSnapshotLike): BlockRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreBlockDocumentSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu chặn.");
  }

  const doc = parsed.output;

  if (snapshot.id !== makeBlockDocumentId(doc.blocker_id, doc.blocked_id)) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu chặn.");
  }

  return {
    blockerId: doc.blocker_id,
    blockedId: doc.blocked_id,
    createdAt: doc.created_at,
  };
}

export function encodeConversation(record: ConversationRecord): FirestoreConversationDocument {
  validateConversationId(record.id);
  const pair = toCanonicalUserPair(validateUserId(record.userLow), validateUserId(record.userHigh));

  const parsed = v.safeParse(FirestoreConversationDocumentSchema, {
    friendship_id: record.friendshipId,
    user_low: pair.userLow,
    user_high: pair.userHigh,
    created_at: record.createdAt,
    last_message_at: record.lastMessageAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_CONVERSATION_DATA", "Dữ liệu cuộc trò chuyện không hợp lệ.");
  }

  return parsed.output;
}

export function decodeConversation(
  snapshot: FirestoreSocialSnapshotLike,
): ConversationRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsedId = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsedDoc = v.safeParse(FirestoreConversationDocumentSchema, snapshot.data());

  if (!parsedId.success || !parsedDoc.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu cuộc trò chuyện.");
  }

  const doc = parsedDoc.output;

  return {
    id: parsedId.output,
    friendshipId: doc.friendship_id,
    userLow: doc.user_low,
    userHigh: doc.user_high,
    createdAt: doc.created_at,
    lastMessageAt: doc.last_message_at,
  };
}

export function decodeConversationLock(snapshot: FirestoreSocialSnapshotLike): string | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreConversationFriendshipLockSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu cuộc trò chuyện.");
  }

  return parsed.output.conversation_id;
}

export function encodeReport(record: ReportRecord): FirestoreReportDocument {
  validateReportId(record.id);

  const parsed = v.safeParse(FirestoreReportDocumentSchema, {
    reporter_id: record.reporterId,
    reported_user_id: record.reportedUserId,
    spark_id: record.sparkId,
    category: record.category,
    description: record.description,
    status: record.status,
    created_at: record.createdAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_REPORT_DATA", "Dữ liệu báo cáo không hợp lệ.");
  }

  return parsed.output;
}

export function decodeReport(snapshot: FirestoreSocialSnapshotLike): ReportRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsedId = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsedDoc = v.safeParse(FirestoreReportDocumentSchema, snapshot.data());

  if (!parsedId.success || !parsedDoc.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu báo cáo.");
  }

  const doc = parsedDoc.output;

  return {
    id: parsedId.output,
    reporterId: doc.reporter_id,
    reportedUserId: doc.reported_user_id,
    sparkId: doc.spark_id,
    category: doc.category,
    description: doc.description,
    status: doc.status,
    createdAt: doc.created_at,
  };
}
