import * as v from "valibot";
import { ROOM_LEAVE_REASONS, ROOM_PARTICIPANT_ROLES, ROOM_STATES } from "../domain/room.js";
import { RoomTitleSchema } from "./room.schema.js";
import { FirestoreSocialIdSchema } from "./firestore-social.schema.js";

export const FirestoreRoomTimestampSchema = v.pipe(v.string(), v.isoTimestamp());

export const FirestoreRoomDocumentSchema = v.pipe(
  v.object({
    owner_id: v.nullable(FirestoreSocialIdSchema),
    title: v.nullable(RoomTitleSchema),
    state: v.picklist(ROOM_STATES),
    max_participants: v.pipe(
      v.number(),
      v.check((value) => Number.isFinite(value)),
    ),
    created_at: FirestoreRoomTimestampSchema,
    ended_at: v.nullable(FirestoreRoomTimestampSchema),
    ended_by: v.nullable(FirestoreSocialIdSchema),
  }),
  v.check((room) =>
    room.state === "ended"
      ? room.ended_at !== null && room.ended_by !== null
      : room.owner_id !== null && room.ended_at === null && room.ended_by === null,
  ),
);

export const FirestoreRoomParticipantSchema = v.pipe(
  v.object({
    room_id: FirestoreSocialIdSchema,
    role: v.picklist(ROOM_PARTICIPANT_ROLES),
    joined_at: FirestoreRoomTimestampSchema,
    left_at: v.nullable(FirestoreRoomTimestampSchema),
    leave_reason: v.nullable(v.picklist(ROOM_LEAVE_REASONS)),
  }),
  v.check((participant) => (participant.left_at === null) === (participant.leave_reason === null)),
);

export const FirestoreRoomMembershipSchema = v.object({ room_id: FirestoreSocialIdSchema });

export type FirestoreRoomDocument = v.InferOutput<typeof FirestoreRoomDocumentSchema>;

export type FirestoreRoomParticipantDocument = v.InferOutput<typeof FirestoreRoomParticipantSchema>;

export type FirestoreRoomMembershipDocument = v.InferOutput<typeof FirestoreRoomMembershipSchema>;
