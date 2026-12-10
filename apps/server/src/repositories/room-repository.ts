import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import type { DirectCallRecord } from "../domain/calls.js";
import type { RoomParticipantRecord, RoomRecord } from "../domain/room.js";

const RoomSchema = v.object({
  id: v.string(),
  name: v.string(),
  owner_id: v.string(),
  state: v.picklist(["created", "active", "ended"]),
  max_participants: v.number(),
  created_at: v.string(),
  ended_at: v.nullable(v.string()),
});

const ParticipantSchema = v.object({
  room_id: v.string(),
  user_id: v.string(),
  role: v.picklist(["owner", "member"]),
  state: v.picklist(["invited", "joined", "left"]),
  joined_at: v.string(),
  left_at: v.nullable(v.string()),
});

const DirectCallSchema = v.object({
  id: v.string(),
  caller_id: v.string(),
  callee_id: v.string(),
  state: v.picklist(["ringing", "accepted", "declined", "missed", "ended"]),
  created_at: v.string(),
  answered_at: v.nullable(v.string()),
  ended_at: v.nullable(v.string()),
});

export interface RoomRepository {
  findRoomById(roomId: string): Promise<RoomRecord | null>;
  saveRoom(room: RoomRecord): Promise<void>;
  listParticipants(roomId: string): Promise<readonly RoomParticipantRecord[]>;
  listActiveRoomsForUser(userId: string): Promise<readonly RoomRecord[]>;
  saveParticipant(participant: RoomParticipantRecord): Promise<void>;
  findCallById(callId: string): Promise<DirectCallRecord | null>;
  saveCall(call: DirectCallRecord): Promise<void>;
}

function mapRoom(raw: v.InferOutput<typeof RoomSchema>): RoomRecord {
  return {
    id: raw.id,
    name: raw.name,
    ownerId: raw.owner_id,
    state: raw.state,
    maxParticipants: raw.max_participants,
    createdAt: raw.created_at,
    endedAt: raw.ended_at,
  };
}

function mapParticipant(raw: v.InferOutput<typeof ParticipantSchema>): RoomParticipantRecord {
  return {
    roomId: raw.room_id,
    userId: raw.user_id,
    role: raw.role,
    state: raw.state,
    joinedAt: raw.joined_at,
    leftAt: raw.left_at,
  };
}

function mapCall(raw: v.InferOutput<typeof DirectCallSchema>): DirectCallRecord {
  return {
    id: raw.id,
    callerId: raw.caller_id,
    calleeId: raw.callee_id,
    state: raw.state,
    createdAt: raw.created_at,
    answeredAt: raw.answered_at,
    endedAt: raw.ended_at,
  };
}

/**
 * Firestore-backed repository for rooms, participants, and direct calls.
 */
export function createFirestoreRoomRepository(firestore: Firestore): RoomRepository {
  const rooms = firestore.collection("rooms");
  const participants = firestore.collection("room_participants");
  const calls = firestore.collection("direct_calls");

  return {
    async findRoomById(roomId: string): Promise<RoomRecord | null> {
      const snap = await rooms.doc(roomId).get();

      if (!snap.exists) {
        return null;
      }

      return mapRoom(v.parse(RoomSchema, snap.data()));
    },

    async saveRoom(room: RoomRecord): Promise<void> {
      await rooms.doc(room.id).set(
        {
          id: room.id,
          name: room.name,
          owner_id: room.ownerId,
          state: room.state,
          max_participants: room.maxParticipants,
          created_at: room.createdAt,
          ended_at: room.endedAt,
        },
        { merge: true },
      );
    },

    async listParticipants(roomId: string): Promise<readonly RoomParticipantRecord[]> {
      const snap = await participants.where("room_id", "==", roomId).get();

      return snap.docs.map((doc) => mapParticipant(v.parse(ParticipantSchema, doc.data())));
    },

    async listActiveRoomsForUser(userId: string): Promise<readonly RoomRecord[]> {
      const snap = await participants
        .where("user_id", "==", userId)
        .where("state", "==", "joined")
        .get();

      const roomIds = snap.docs.map((doc) => v.parse(ParticipantSchema, doc.data()).room_id);

      const loaded = await Promise.all(roomIds.map((id) => this.findRoomById(id)));

      return loaded.filter((room): room is RoomRecord => room !== null && room.state !== "ended");
    },

    async saveParticipant(participant: RoomParticipantRecord): Promise<void> {
      await participants.doc(`${participant.roomId}__${participant.userId}`).set({
        room_id: participant.roomId,
        user_id: participant.userId,
        role: participant.role,
        state: participant.state,
        joined_at: participant.joinedAt,
        left_at: participant.leftAt,
      });
    },

    async findCallById(callId: string): Promise<DirectCallRecord | null> {
      const snap = await calls.doc(callId).get();

      if (!snap.exists) {
        return null;
      }

      return mapCall(v.parse(DirectCallSchema, snap.data()));
    },

    async saveCall(call: DirectCallRecord): Promise<void> {
      await calls.doc(call.id).set(
        {
          id: call.id,
          caller_id: call.callerId,
          callee_id: call.calleeId,
          state: call.state,
          created_at: call.createdAt,
          answered_at: call.answeredAt,
          ended_at: call.endedAt,
        },
        { merge: true },
      );
    },
  };
}

/**
 * In-memory room and direct-call repository for unit and route tests.
 */
export function createInMemoryRoomRepository(): RoomRepository {
  const rooms = new Map<string, RoomRecord>();
  const participants = new Map<string, RoomParticipantRecord>();
  const calls = new Map<string, DirectCallRecord>();

  return {
    async findRoomById(roomId: string): Promise<RoomRecord | null> {
      return rooms.get(roomId) ?? null;
    },

    async saveRoom(room: RoomRecord): Promise<void> {
      rooms.set(room.id, room);
    },

    async listParticipants(roomId: string): Promise<readonly RoomParticipantRecord[]> {
      const result: RoomParticipantRecord[] = [];

      for (const participant of participants.values()) {
        if (participant.roomId === roomId) {
          result.push(participant);
        }
      }

      return result;
    },

    async listActiveRoomsForUser(userId: string): Promise<readonly RoomRecord[]> {
      const result: RoomRecord[] = [];

      for (const participant of participants.values()) {
        if (participant.userId === userId && participant.state === "joined") {
          const room = rooms.get(participant.roomId);

          if (room !== undefined && room.state !== "ended") {
            result.push(room);
          }
        }
      }

      return result;
    },

    async saveParticipant(participant: RoomParticipantRecord): Promise<void> {
      participants.set(`${participant.roomId}__${participant.userId}`, participant);
    },

    async findCallById(callId: string): Promise<DirectCallRecord | null> {
      return calls.get(callId) ?? null;
    },

    async saveCall(call: DirectCallRecord): Promise<void> {
      calls.set(call.id, call);
    },
  };
}
