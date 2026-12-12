import {
  isActiveRoomParticipant,
  resolveRoomStateForParticipantCount,
  selectNextRoomOwner,
} from "../../domain/room.js";
import type { RoomParticipantRecord, RoomRecord } from "../../types/domain.js";
import type { LeaveRoomRepoResult, RoomWithParticipants } from "../../types/repositories.js";

export function planRoomLeave(
  entry: RoomWithParticipants,
  userId: string,
  leftAt: string,
  reason: "left" | "blocked",
): LeaveRoomRepoResult {
  if (entry.room.state === "ended") {
    return { ok: false, reason: "ROOM_ENDED" };
  }

  if (
    !entry.participants.some(
      (participant) => participant.userId === userId && isActiveRoomParticipant(participant),
    )
  ) {
    return { ok: false, reason: "NOT_ROOM_PARTICIPANT" };
  }

  let participants: RoomParticipantRecord[] = entry.participants.map((participant) =>
    participant.userId === userId
      ? { ...participant, role: "member", leftAt, leaveReason: reason }
      : participant,
  );

  const remaining = participants.filter(isActiveRoomParticipant);
  let room: RoomRecord;

  if (remaining.length === 0) {
    room = { ...entry.room, ownerId: null, state: "ended", endedAt: leftAt, endedBy: userId };
  } else {
    const ownerId =
      entry.room.ownerId === userId
        ? (selectNextRoomOwner(remaining)?.userId ?? null)
        : entry.room.ownerId;

    participants = participants.map((participant) =>
      participant.userId === ownerId ? { ...participant, role: "owner" } : participant,
    );
    room = {
      ...entry.room,
      ownerId,
      state: resolveRoomStateForParticipantCount(entry.room.state, remaining.length),
    };
  }

  return { ok: true, room, participants, nextOwnerId: room.ownerId };
}
