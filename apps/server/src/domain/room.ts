export const MAX_ROOM_PARTICIPANTS = 5;

export type RoomState = "created" | "active" | "ended";

export type ParticipantRole = "owner" | "member";

export type ParticipantState = "invited" | "joined" | "left";

export interface RoomRecord {
  readonly id: string;
  readonly name: string;
  readonly ownerId: string;
  readonly state: RoomState;
  readonly maxParticipants: number;
  readonly createdAt: string;
  readonly endedAt: string | null;
}

export interface RoomParticipantRecord {
  readonly roomId: string;
  readonly userId: string;
  readonly role: ParticipantRole;
  readonly state: ParticipantState;
  readonly joinedAt: string;
  readonly leftAt: string | null;
}

export type RoomJoinCheck =
  | { readonly ok: true; readonly nextRoomState: RoomState }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

/**
 * Validates whether a user can join a room under the five-person cap.
 */
export function evaluateRoomJoin(
  room: RoomRecord,
  activeParticipants: readonly RoomParticipantRecord[],
  joiningUserId: string,
): RoomJoinCheck {
  if (room.state === "ended") {
    return {
      ok: false,
      code: "ROOM_ENDED",
      message: "Phòng này đã kết thúc.",
    };
  }

  const alreadyJoined = activeParticipants.some(
    (participant) => participant.userId === joiningUserId && participant.state === "joined",
  );

  if (alreadyJoined) {
    return { ok: true, nextRoomState: room.state };
  }

  const activeCount = activeParticipants.filter(
    (participant) => participant.state === "joined",
  ).length;

  if (activeCount >= room.maxParticipants) {
    return {
      ok: false,
      code: "ROOM_FULL",
      message: "Phòng đã đạt tối đa 5 thành viên.",
    };
  }

  const nextCount = activeCount + 1;
  const nextRoomState: RoomState = nextCount >= 2 ? "active" : room.state;

  return { ok: true, nextRoomState };
}
