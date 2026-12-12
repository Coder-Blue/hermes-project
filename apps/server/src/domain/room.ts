import type {
  RoomJoinEvaluation,
  RoomLeaveReason,
  RoomParticipantRecord,
  RoomParticipantRole,
  RoomRecord,
  RoomState,
} from "../types/domain.js";

export type {
  RoomJoinEvaluation,
  RoomLeaveReason,
  RoomParticipantRecord,
  RoomParticipantRole,
  RoomRecord,
  RoomState,
};

export const MAX_ROOM_PARTICIPANTS = 5;
export const MIN_ROOM_PARTICIPANTS = 3;
export const DEFAULT_ROOM_MAX_PARTICIPANTS = 5;

export const ROOM_STATES = ["created", "active", "ended"] as const;
export const ROOM_PARTICIPANT_ROLES = ["owner", "member"] as const;
export const ROOM_LEAVE_REASONS = ["left", "blocked", "room_ended"] as const;

export function resolveEffectiveRoomCap(maxParticipants: number): number {
  if (!Number.isFinite(maxParticipants) || maxParticipants <= 0) {
    return 0;
  }

  const truncated = Math.trunc(maxParticipants);

  return Math.min(Math.max(truncated, MIN_ROOM_PARTICIPANTS), MAX_ROOM_PARTICIPANTS);
}

export function isActiveRoomParticipant(participant: RoomParticipantRecord): boolean {
  return participant.leftAt === null;
}

export function resolveRoomStateForParticipantCount(
  currentState: RoomState,
  activeCount: number,
): RoomState {
  if (currentState === "ended") {
    return "ended";
  }

  if (activeCount >= MIN_ROOM_PARTICIPANTS) {
    return "active";
  }

  return "created";
}

export function selectNextRoomOwner(
  participants: readonly RoomParticipantRecord[],
): RoomParticipantRecord | null {
  const active = participants
    .filter(isActiveRoomParticipant)
    .toSorted((a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId));

  return active[0] ?? null;
}

export function evaluateRoomJoin(params: {
  room: RoomRecord;
  participants: readonly RoomParticipantRecord[];
  userId: string;
}): RoomJoinEvaluation {
  if (params.room.state === "ended") {
    return { ok: false, reason: "ROOM_ENDED" };
  }

  const activeParticipants = params.participants.filter(isActiveRoomParticipant);

  if (activeParticipants.some((participant) => participant.userId === params.userId)) {
    return { ok: true, alreadyJoined: true };
  }

  const effectiveCap = resolveEffectiveRoomCap(params.room.maxParticipants);

  if (activeParticipants.length >= effectiveCap) {
    return { ok: false, reason: "ROOM_FULL" };
  }

  return { ok: true, alreadyJoined: false };
}
