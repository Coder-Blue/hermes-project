import * as v from "valibot";
import { resolveEffectiveRoomCap } from "../../domain/room.js";
import { appError } from "../../lib/app-error.js";
import {
  FirestoreRoomDocumentSchema,
  FirestoreRoomMembershipSchema,
  FirestoreRoomParticipantSchema,
  FirestoreRoomTimestampSchema,
} from "../../schemas/firestore-room.schema.js";
import { FirestoreSocialIdSchema } from "../../schemas/firestore-social.schema.js";
import type { RoomParticipantRecord, RoomRecord } from "../../types/domain.js";
import type { FirestoreDocumentSnapshotLike } from "../../types/firebase.js";

export function validateRoomId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_ROOM_ID", "Mã phòng không hợp lệ.");
  }

  return parsed.output;
}

export function validateRoomUserId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_USER_ID", "Mã người dùng không hợp lệ.");
  }

  return parsed.output;
}

export function validateRoomTimestamp(at: string): string {
  const parsed = v.safeParse(FirestoreRoomTimestampSchema, at);

  if (!parsed.success) {
    throw appError(400, "INVALID_ROOM_TIMESTAMP", "Thời gian phòng không hợp lệ.");
  }

  return parsed.output;
}

export function encodeRoom(room: RoomRecord) {
  validateRoomId(room.id);

  const parsed = v.safeParse(FirestoreRoomDocumentSchema, {
    owner_id: room.ownerId,
    title: room.title,
    state: room.state,
    max_participants: resolveEffectiveRoomCap(room.maxParticipants),
    created_at: room.createdAt,
    ended_at: room.endedAt,
    ended_by: room.endedBy,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_ROOM_DATA", "Dữ liệu phòng không hợp lệ.");
  }

  return parsed.output;
}

export function decodeRoom(snapshot: FirestoreDocumentSnapshotLike): RoomRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const id = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsed = v.safeParse(FirestoreRoomDocumentSchema, snapshot.data());

  if (!id.success || !parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu phòng.");
  }

  const doc = parsed.output;

  return {
    id: id.output,
    ownerId: doc.owner_id,
    title: doc.title,
    state: doc.state,
    maxParticipants: resolveEffectiveRoomCap(doc.max_participants),
    createdAt: doc.created_at,
    endedAt: doc.ended_at,
    endedBy: doc.ended_by,
  };
}

export function encodeRoomParticipant(participant: RoomParticipantRecord) {
  validateRoomId(participant.roomId);
  validateRoomUserId(participant.userId);

  const parsed = v.safeParse(FirestoreRoomParticipantSchema, {
    room_id: participant.roomId,
    role: participant.role,
    joined_at: participant.joinedAt,
    left_at: participant.leftAt,
    leave_reason: participant.leaveReason,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_ROOM_PARTICIPANT_DATA", "Dữ liệu thành viên phòng không hợp lệ.");
  }

  return parsed.output;
}

export function decodeRoomParticipant(
  roomId: string,
  snapshot: FirestoreDocumentSnapshotLike,
): RoomParticipantRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const id = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsed = v.safeParse(FirestoreRoomParticipantSchema, snapshot.data());

  if (!id.success || !parsed.success || parsed.output.room_id !== roomId) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc thành viên phòng.");
  }

  const doc = parsed.output;

  return {
    roomId,
    userId: id.output,
    role: doc.role,
    joinedAt: doc.joined_at,
    leftAt: doc.left_at,
    leaveReason: doc.leave_reason,
  };
}

export function decodeRoomMembership(snapshot: FirestoreDocumentSnapshotLike): string {
  const id = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsed = v.safeParse(FirestoreRoomMembershipSchema, snapshot.data());

  if (!id.success || !parsed.success || id.output !== parsed.output.room_id) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc danh sách phòng.");
  }

  return id.output;
}
