import type { Clock } from "../domain/age-gate.js";
import {
  MAX_ROOM_PARTICIPANTS,
  type RoomParticipantRecord,
  type RoomRecord,
  evaluateRoomJoin,
} from "../domain/room.js";
import { HttpError } from "../middleware/error.js";
import type { RealtimeHub } from "../realtime/hub.js";
import type { RoomRepository } from "../repositories/room-repository.js";
import type { SocialRepository } from "../repositories/social-repository.js";
import type { UserRepository } from "../repositories/user-repository.js";

export interface RoomDetails {
  readonly room: RoomRecord;
  readonly participants: readonly RoomParticipantRecord[];
}

export interface SfuTokenGrant {
  readonly roomId: string;
  readonly userId: string;
  readonly token: string;
  readonly expiresAt: string;
}

export interface RoomService {
  createRoom(userId: string, name: string): Promise<RoomDetails>;
  getRoom(userId: string, roomId: string): Promise<RoomDetails>;
  joinRoom(userId: string, roomId: string): Promise<RoomDetails>;
  leaveRoom(userId: string, roomId: string): Promise<void>;
  endRoom(userId: string, roomId: string): Promise<RoomRecord>;
  issueSfuToken(userId: string, roomId: string): Promise<SfuTokenGrant>;
}

export interface RoomServiceDependencies {
  readonly users: UserRepository;
  readonly rooms: RoomRepository;
  readonly social: SocialRepository;
  readonly hub: RealtimeHub;
  readonly clock: Clock;
}

/**
 * Service handling 3-5 person group Rooms, membership caps, and SFU token grants.
 */
export function createRoomService(deps: RoomServiceDependencies): RoomService {
  return {
    async createRoom(userId: string, name: string): Promise<RoomDetails> {
      const user = await deps.users.findById(userId);

      if (user === null || user.ageVerifiedAt === null) {
        throw new HttpError(
          403,
          "AGE_VERIFICATION_REQUIRED",
          "Vui lòng xác minh độ tuổi trước khi tạo phòng.",
        );
      }

      const nowIso = deps.clock.nowIso();

      const room: RoomRecord = {
        id: crypto.randomUUID(),
        name,
        ownerId: userId,
        state: "created",
        maxParticipants: MAX_ROOM_PARTICIPANTS,
        createdAt: nowIso,
        endedAt: null,
      };

      const ownerParticipant: RoomParticipantRecord = {
        roomId: room.id,
        userId,
        role: "owner",
        state: "joined",
        joinedAt: nowIso,
        leftAt: null,
      };

      await deps.rooms.saveRoom(room);
      await deps.rooms.saveParticipant(ownerParticipant);

      return {
        room,
        participants: [ownerParticipant],
      };
    },

    async getRoom(userId: string, roomId: string): Promise<RoomDetails> {
      const room = await deps.rooms.findRoomById(roomId);

      if (room === null) {
        throw new HttpError(404, "ROOM_NOT_FOUND", "Không tìm thấy phòng.");
      }

      const participants = await deps.rooms.listParticipants(roomId);

      const isJoined = participants.some((p) => p.userId === userId && p.state === "joined");

      if (!isJoined && room.ownerId !== userId) {
        throw new HttpError(403, "ROOM_FORBIDDEN", "Bạn không phải thành viên của phòng này.");
      }

      return { room, participants };
    },

    async joinRoom(userId: string, roomId: string): Promise<RoomDetails> {
      const user = await deps.users.findById(userId);

      if (user === null || user.ageVerifiedAt === null) {
        throw new HttpError(
          403,
          "AGE_VERIFICATION_REQUIRED",
          "Vui lòng xác minh độ tuổi trước khi tham gia phòng.",
        );
      }

      const room = await deps.rooms.findRoomById(roomId);

      if (room === null) {
        throw new HttpError(404, "ROOM_NOT_FOUND", "Không tìm thấy phòng.");
      }

      const participants = await deps.rooms.listParticipants(roomId);
      const blockedSet = await deps.social.listBlockedUserIdsFor(userId);

      for (const participant of participants) {
        if (participant.state === "joined" && blockedSet.has(participant.userId)) {
          throw new HttpError(
            403,
            "ROOM_BLOCKED_CONFLICT",
            "Không thể tham gia phòng do có người dùng bị chặn.",
          );
        }
      }

      const check = evaluateRoomJoin(room, participants, userId);

      if (!check.ok) {
        throw new HttpError(409, check.code, check.message);
      }

      const nowIso = deps.clock.nowIso();

      const updatedRoom: RoomRecord =
        check.nextRoomState !== room.state ? { ...room, state: check.nextRoomState } : room;

      if (updatedRoom !== room) {
        await deps.rooms.saveRoom(updatedRoom);
      }

      const existing = participants.find((p) => p.userId === userId);

      const participantRecord: RoomParticipantRecord = {
        roomId,
        userId,
        role: existing?.role ?? "member",
        state: "joined",
        joinedAt: existing?.state === "joined" ? existing.joinedAt : nowIso,
        leftAt: null,
      };

      await deps.rooms.saveParticipant(participantRecord);

      const nextParticipants = await deps.rooms.listParticipants(roomId);
      const notifyIds: string[] = [];

      for (const p of nextParticipants) {
        if (p.state === "joined" && p.userId !== userId) {
          notifyIds.push(p.userId);
        }
      }

      deps.hub.sendToUsers(notifyIds, {
        version: 1,
        type: "room.joined",
        roomId,
        userId,
      });

      return { room: updatedRoom, participants: nextParticipants };
    },

    async leaveRoom(userId: string, roomId: string): Promise<void> {
      const room = await deps.rooms.findRoomById(roomId);

      if (room === null) {
        throw new HttpError(404, "ROOM_NOT_FOUND", "Không tìm thấy phòng.");
      }

      const participants = await deps.rooms.listParticipants(roomId);

      const existing = participants.find((p) => p.userId === userId && p.state === "joined");

      if (existing === undefined) {
        return;
      }

      const nowIso = deps.clock.nowIso();

      await deps.rooms.saveParticipant({
        ...existing,
        state: "left",
        leftAt: nowIso,
      });

      const notifyIds: string[] = [];

      for (const p of participants) {
        if (p.state === "joined" && p.userId !== userId) {
          notifyIds.push(p.userId);
        }
      }

      deps.hub.sendToUsers(notifyIds, {
        version: 1,
        type: "room.left",
        roomId,
        userId,
      });
    },

    async endRoom(userId: string, roomId: string): Promise<RoomRecord> {
      const room = await deps.rooms.findRoomById(roomId);

      if (room === null) {
        throw new HttpError(404, "ROOM_NOT_FOUND", "Không tìm thấy phòng.");
      }

      if (room.ownerId !== userId) {
        throw new HttpError(403, "ROOM_OWNER_REQUIRED", "Chỉ chủ phòng mới có thể kết thúc phòng.");
      }

      if (room.state === "ended") {
        return room;
      }

      const nowIso = deps.clock.nowIso();

      const endedRoom: RoomRecord = {
        ...room,
        state: "ended",
        endedAt: nowIso,
      };

      await deps.rooms.saveRoom(endedRoom);

      const participants = await deps.rooms.listParticipants(roomId);
      const notifyIds: string[] = [];

      for (const p of participants) {
        if (p.state === "joined") {
          notifyIds.push(p.userId);
        }
      }

      deps.hub.sendToUsers(notifyIds, {
        version: 1,
        type: "room.ended",
        roomId,
      });

      return endedRoom;
    },

    async issueSfuToken(userId: string, roomId: string): Promise<SfuTokenGrant> {
      const room = await deps.rooms.findRoomById(roomId);

      if (room === null || room.state === "ended") {
        throw new HttpError(404, "ROOM_NOT_FOUND", "Phòng không tồn tại hoặc đã kết thúc.");
      }

      const participants = await deps.rooms.listParticipants(roomId);

      const joined = participants.some((p) => p.userId === userId && p.state === "joined");

      if (!joined) {
        throw new HttpError(
          403,
          "ROOM_FORBIDDEN",
          "Bạn cần tham gia phòng trước khi lấy mã kết nối SFU.",
        );
      }

      const expiresAt = new Date(Date.parse(deps.clock.nowIso()) + 15 * 60 * 1000).toISOString();

      return {
        roomId,
        userId,
        token: `sfu_${roomId}_${userId}_${crypto.randomUUID()}`,
        expiresAt,
      };
    },
  };
}
