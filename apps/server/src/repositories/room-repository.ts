import {
  type RoomLeaveReason,
  type RoomParticipantRecord,
  type RoomRecord,
  evaluateRoomJoin,
  isActiveRoomParticipant,
  resolveEffectiveRoomCap,
  resolveRoomStateForParticipantCount,
  selectNextRoomOwner,
} from "../domain/room.js";
import type {
  EndRoomRepoResult,
  JoinRoomRepoResult,
  LeaveRoomRepoResult,
  RoomRepository,
  RoomWithParticipants,
} from "../types/repositories.js";

export type {
  EndRoomRepoResult,
  JoinRoomRepoResult,
  LeaveRoomRepoResult,
  RoomRepository,
  RoomWithParticipants,
};

type StoredRoomEntry = {
  room: RoomRecord;
  participants: Map<string, RoomParticipantRecord>;
};

function cloneRoom(room: RoomRecord): RoomRecord {
  return { ...room };
}

function cloneParticipant(participant: RoomParticipantRecord): RoomParticipantRecord {
  return { ...participant };
}

function sortParticipants(participants: Iterable<RoomParticipantRecord>): RoomParticipantRecord[] {
  return [...participants]
    .map(cloneParticipant)
    .toSorted((a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId));
}

function toRoomWithParticipants(entry: StoredRoomEntry): RoomWithParticipants {
  return {
    room: cloneRoom(entry.room),
    participants: sortParticipants(entry.participants.values()),
  };
}

export function createInMemoryRoomRepository(
  initialRooms: readonly RoomWithParticipants[] = [],
): RoomRepository {
  const store = new Map<string, StoredRoomEntry>();

  for (const item of initialRooms) {
    const participants = new Map<string, RoomParticipantRecord>(
      item.participants.map((p) => [p.userId, cloneParticipant(p)]),
    );

    store.set(item.room.id, {
      room: cloneRoom(item.room),
      participants,
    });
  }

  return {
    async create(
      room: RoomRecord,
      ownerParticipant: RoomParticipantRecord,
    ): Promise<RoomWithParticipants> {
      const clampedRoom: RoomRecord = {
        ...cloneRoom(room),
        maxParticipants: resolveEffectiveRoomCap(room.maxParticipants),
      };

      const participants = new Map<string, RoomParticipantRecord>([
        [ownerParticipant.userId, cloneParticipant(ownerParticipant)],
      ]);

      const entry: StoredRoomEntry = {
        room: clampedRoom,
        participants,
      };

      store.set(clampedRoom.id, entry);

      return toRoomWithParticipants(entry);
    },

    async findById(roomId: string): Promise<RoomWithParticipants | null> {
      const entry = store.get(roomId);

      return entry === undefined ? null : toRoomWithParticipants(entry);
    },

    async listActiveByUserId(userId: string): Promise<RoomWithParticipants[]> {
      const results: RoomWithParticipants[] = [];

      for (const entry of store.values()) {
        if (entry.room.state === "ended") {
          continue;
        }

        const participant = entry.participants.get(userId);

        if (participant !== undefined && isActiveRoomParticipant(participant)) {
          results.push(toRoomWithParticipants(entry));
        }
      }

      return results.toSorted(
        (a, b) =>
          b.room.createdAt.localeCompare(a.room.createdAt) || a.room.id.localeCompare(b.room.id),
      );
    },

    async joinParticipant(
      roomId: string,
      userId: string,
      joinedAt: string,
    ): Promise<JoinRoomRepoResult> {
      const entry = store.get(roomId);

      if (entry === undefined) {
        return { ok: false, reason: "ROOM_NOT_FOUND" };
      }

      const evaluation = evaluateRoomJoin({
        room: entry.room,
        participants: [...entry.participants.values()],
        userId,
      });

      if (!evaluation.ok) {
        return { ok: false, reason: evaluation.reason };
      }

      if (evaluation.alreadyJoined) {
        return {
          ok: true,
          alreadyJoined: true,
          room: cloneRoom(entry.room),
          participants: sortParticipants(entry.participants.values()),
        };
      }

      const nextParticipant: RoomParticipantRecord = {
        roomId,
        userId,
        role: entry.room.ownerId === userId ? "owner" : "member",
        joinedAt,
        leftAt: null,
        leaveReason: null,
      };

      entry.participants.set(userId, nextParticipant);

      const activeCount = [...entry.participants.values()].filter(isActiveRoomParticipant).length;

      entry.room = {
        ...entry.room,
        state: resolveRoomStateForParticipantCount(entry.room.state, activeCount),
      };

      return {
        ok: true,
        alreadyJoined: false,
        room: cloneRoom(entry.room),
        participants: sortParticipants(entry.participants.values()),
      };
    },

    async leaveParticipant(
      roomId: string,
      userId: string,
      leftAt: string,
      reason: Extract<RoomLeaveReason, "left" | "blocked"> = "left",
    ): Promise<LeaveRoomRepoResult> {
      const entry = store.get(roomId);

      if (entry === undefined) {
        return { ok: false, reason: "ROOM_NOT_FOUND" };
      }

      if (entry.room.state === "ended") {
        return { ok: false, reason: "ROOM_ENDED" };
      }

      const existing = entry.participants.get(userId);

      if (existing === undefined || !isActiveRoomParticipant(existing)) {
        return { ok: false, reason: "NOT_ROOM_PARTICIPANT" };
      }

      entry.participants.set(userId, {
        ...existing,
        role: "member",
        leftAt,
        leaveReason: reason,
      });

      const remainingActive = [...entry.participants.values()].filter(isActiveRoomParticipant);

      if (remainingActive.length === 0) {
        entry.room = {
          ...entry.room,
          ownerId: null,
          state: "ended",
          endedAt: leftAt,
          endedBy: userId,
        };

        return {
          ok: true,
          room: cloneRoom(entry.room),
          participants: sortParticipants(entry.participants.values()),
          nextOwnerId: null,
        };
      }

      entry.room = {
        ...entry.room,
        state: resolveRoomStateForParticipantCount(entry.room.state, remainingActive.length),
      };

      let nextOwnerId = entry.room.ownerId;

      if (entry.room.ownerId === userId) {
        const promoted = selectNextRoomOwner(remainingActive);
        nextOwnerId = promoted?.userId ?? null;

        if (promoted !== null) {
          entry.participants.set(promoted.userId, {
            ...promoted,
            role: "owner",
          });
        }

        entry.room = {
          ...entry.room,
          ownerId: nextOwnerId,
        };
      }

      return {
        ok: true,
        room: cloneRoom(entry.room),
        participants: sortParticipants(entry.participants.values()),
        nextOwnerId,
      };
    },

    async endRoom(roomId: string, actorId: string, endedAt: string): Promise<EndRoomRepoResult> {
      const entry = store.get(roomId);

      if (entry === undefined) {
        return { ok: false, reason: "ROOM_NOT_FOUND" };
      }

      if (entry.room.state === "ended") {
        return { ok: false, reason: "ROOM_ENDED" };
      }

      if (entry.room.ownerId !== actorId) {
        return { ok: false, reason: "NOT_ROOM_OWNER" };
      }

      const evictedUserIds: string[] = [];

      for (const [participantId, participant] of entry.participants.entries()) {
        if (isActiveRoomParticipant(participant)) {
          evictedUserIds.push(participantId);
          entry.participants.set(participantId, {
            ...participant,
            leftAt: endedAt,
            leaveReason: "room_ended",
          });
        }
      }

      entry.room = {
        ...entry.room,
        state: "ended",
        endedAt,
        endedBy: actorId,
      };

      return {
        ok: true,
        room: cloneRoom(entry.room),
        participants: sortParticipants(entry.participants.values()),
        evictedUserIds,
      };
    },
  };
}
