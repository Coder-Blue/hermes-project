import type { AuthPrincipal } from "../domain/auth.js";
import {
  DEFAULT_ROOM_MAX_PARTICIPANTS,
  type RoomParticipantRecord,
  type RoomRecord,
  isActiveRoomParticipant,
  resolveEffectiveRoomCap,
} from "../domain/room.js";
import { resolveEligibleUser } from "./eligibility.js";
import type {
  CreateRoomResult,
  EndRoomResult,
  GetRoomResult,
  IssueRoomSfuTokenResult,
  JoinRoomResult,
  LeaveRoomResult,
  ListRoomsResult,
  RoomDetails,
  RoomFailureReason,
  RoomParticipantView,
  RoomService,
  RoomServiceDependencies,
} from "../types/services.js";

export type {
  CreateRoomResult,
  EndRoomResult,
  GetRoomResult,
  IssueRoomSfuTokenResult,
  JoinRoomResult,
  LeaveRoomResult,
  ListRoomsResult,
  RoomDetails,
  RoomFailureReason,
  RoomParticipantView,
  RoomService,
  RoomServiceDependencies,
};

async function buildRoomDetails(
  deps: RoomServiceDependencies,
  room: RoomRecord,
  participants: readonly RoomParticipantRecord[],
): Promise<RoomDetails> {
  const active = participants.filter(isActiveRoomParticipant);
  const activeIds = active.map((participant) => participant.userId);

  const [users, profiles] = await Promise.all([
    activeIds.length === 0 ? Promise.resolve([]) : deps.users.findByIds(activeIds),
    activeIds.length === 0 ? Promise.resolve([]) : deps.profiles.findByUserIds(activeIds),
  ]);

  const usersById = new Map(users.map((user) => [user.id, user]));
  const profilesById = new Map(profiles.map((profile) => [profile.userId, profile]));

  const participantViews: RoomParticipantView[] = active.map((participant) => {
    const user = usersById.get(participant.userId);
    const profile = profilesById.get(participant.userId);

    return {
      userId: participant.userId,
      displayName: user?.displayName ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      role: participant.role,
      joinedAt: participant.joinedAt,
    };
  });

  return {
    id: room.id,
    ownerId: room.ownerId,
    title: room.title,
    state: room.state,
    maxParticipants: resolveEffectiveRoomCap(room.maxParticipants),
    participantCount: participantViews.length,
    participants: participantViews,
    createdAt: room.createdAt,
    endedAt: room.endedAt,
  };
}

async function hasBlockedConflictWithActiveParticipants(
  deps: RoomServiceDependencies,
  userId: string,
  participants: readonly RoomParticipantRecord[],
): Promise<boolean> {
  for (const participant of participants) {
    if (!isActiveRoomParticipant(participant) || participant.userId === userId) {
      continue;
    }

    if (await deps.blocks.isBlocked(userId, participant.userId)) {
      return true;
    }
  }

  return false;
}

export function createRoomService(deps: RoomServiceDependencies): RoomService {
  return {
    async listMyRooms(principal: AuthPrincipal): Promise<ListRoomsResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const activeRooms = await deps.rooms.listActiveByUserId(uid);

      const rooms = await Promise.all(
        activeRooms.map((item) => buildRoomDetails(deps, item.room, item.participants)),
      );

      return { ok: true, rooms };
    },

    async createRoom(
      principal: AuthPrincipal,
      input: { title?: string | null | undefined; maxParticipants?: number | undefined },
    ): Promise<CreateRoomResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const nowIso = deps.clock().toISOString();
      const roomId = deps.idGenerator();
      const requestedMax = input.maxParticipants ?? DEFAULT_ROOM_MAX_PARTICIPANTS;

      const room: RoomRecord = {
        id: roomId,
        ownerId: uid,
        title: input.title ?? null,
        state: "created",
        maxParticipants: resolveEffectiveRoomCap(requestedMax),
        createdAt: nowIso,
        endedAt: null,
        endedBy: null,
      };

      const ownerParticipant: RoomParticipantRecord = {
        roomId,
        userId: uid,
        role: "owner",
        joinedAt: nowIso,
        leftAt: null,
        leaveReason: null,
      };

      const created = await deps.rooms.create(room, ownerParticipant);
      const details = await buildRoomDetails(deps, created.room, created.participants);

      return { ok: true, room: details };
    },

    async getRoom(principal: AuthPrincipal, roomId: string): Promise<GetRoomResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const found = await deps.rooms.findById(roomId);

      if (found === null) {
        return { ok: false, reason: "ROOM_NOT_FOUND" };
      }

      const isParticipant = found.participants.some(
        (participant) => isActiveRoomParticipant(participant) && participant.userId === uid,
      );

      if (!isParticipant) {
        return { ok: false, reason: "NOT_ROOM_PARTICIPANT" };
      }

      const details = await buildRoomDetails(deps, found.room, found.participants);

      return { ok: true, room: details };
    },

    async joinRoom(principal: AuthPrincipal, roomId: string): Promise<JoinRoomResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.rooms.findById(roomId);

      if (existing === null) {
        return { ok: false, reason: "ROOM_NOT_FOUND" };
      }

      if (existing.room.state === "ended") {
        return { ok: false, reason: "ROOM_ENDED" };
      }

      const alreadyActive = existing.participants.some(
        (participant) => isActiveRoomParticipant(participant) && participant.userId === uid,
      );

      if (alreadyActive) {
        const details = await buildRoomDetails(deps, existing.room, existing.participants);

        return { ok: true, room: details };
      }

      if (await hasBlockedConflictWithActiveParticipants(deps, uid, existing.participants)) {
        return { ok: false, reason: "ROOM_BLOCKED_CONFLICT" };
      }

      const nowIso = deps.clock().toISOString();
      const joined = await deps.rooms.joinParticipant(roomId, uid, nowIso);

      if (!joined.ok) {
        return { ok: false, reason: joined.reason };
      }

      if (
        !joined.alreadyJoined &&
        (await hasBlockedConflictWithActiveParticipants(deps, uid, joined.participants))
      ) {
        await deps.rooms.leaveParticipant(roomId, uid, nowIso, "blocked");

        return { ok: false, reason: "ROOM_BLOCKED_CONFLICT" };
      }

      if (!joined.alreadyJoined && deps.onEvent !== undefined) {
        const activeRecipients = joined.participants
          .filter(isActiveRoomParticipant)
          .map((participant) => participant.userId);

        const joinedParticipant = joined.participants.find(
          (participant) => isActiveRoomParticipant(participant) && participant.userId === uid,
        );

        await deps.onEvent({
          type: "room.participant.joined",
          roomId,
          userId: uid,
          role: joinedParticipant?.role ?? "member",
          recipientIds: activeRecipients,
          occurredAt: nowIso,
        });
      }

      const details = await buildRoomDetails(deps, joined.room, joined.participants);

      return { ok: true, room: details };
    },

    async leaveRoom(principal: AuthPrincipal, roomId: string): Promise<LeaveRoomResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const nowIso = deps.clock().toISOString();

      const left = await deps.rooms.leaveParticipant(roomId, uid, nowIso, "left");

      if (!left.ok) {
        return { ok: false, reason: left.reason };
      }

      if (deps.onEvent !== undefined) {
        const activeRecipients = left.participants
          .filter(isActiveRoomParticipant)
          .map((participant) => participant.userId);

        if (activeRecipients.length > 0) {
          await deps.onEvent({
            type: "room.participant.left",
            roomId,
            userId: uid,
            reason: "left",
            nextOwnerId: left.nextOwnerId,
            recipientIds: activeRecipients,
            occurredAt: nowIso,
          });
        }
      }

      const details = await buildRoomDetails(deps, left.room, left.participants);

      return { ok: true, room: details };
    },

    async endRoom(principal: AuthPrincipal, roomId: string): Promise<EndRoomResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const nowIso = deps.clock().toISOString();
      const ended = await deps.rooms.endRoom(roomId, uid, nowIso);

      if (!ended.ok) {
        return { ok: false, reason: ended.reason };
      }

      if (deps.onEvent !== undefined && ended.evictedUserIds.length > 0) {
        await deps.onEvent({
          type: "room.ended",
          roomId,
          endedBy: uid,
          recipientIds: ended.evictedUserIds,
          occurredAt: nowIso,
        });
      }

      const details = await buildRoomDetails(deps, ended.room, ended.participants);

      return { ok: true, room: details };
    },

    async issueSfuToken(
      principal: AuthPrincipal,
      roomId: string,
    ): Promise<IssueRoomSfuTokenResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (deps.sfuTokenIssuer === undefined || deps.sfuTokenIssuer === null) {
        return { ok: false, reason: "SFU_NOT_CONFIGURED" };
      }

      const found = await deps.rooms.findById(roomId);

      if (found === null) {
        return { ok: false, reason: "ROOM_NOT_FOUND" };
      }

      if (found.room.state === "ended") {
        return { ok: false, reason: "ROOM_ENDED" };
      }

      const activeParticipant = found.participants.find(
        (participant) => isActiveRoomParticipant(participant) && participant.userId === uid,
      );

      if (activeParticipant === undefined) {
        return { ok: false, reason: "NOT_ROOM_PARTICIPANT" };
      }

      if (await hasBlockedConflictWithActiveParticipants(deps, uid, found.participants)) {
        return { ok: false, reason: "ROOM_BLOCKED_CONFLICT" };
      }

      const grant = await deps.sfuTokenIssuer.issueRoomToken({
        roomId: found.room.id,
        userId: uid,
        role: activeParticipant.role,
      });

      return { ok: true, grant };
    },

    async evictBlockedPair(blockerId: string, blockedUserId: string): Promise<void> {
      const blockerRooms = await deps.rooms.listActiveByUserId(blockerId);

      for (const entry of blockerRooms) {
        const hasBlockedParticipant = entry.participants.some(
          (participant) =>
            isActiveRoomParticipant(participant) && participant.userId === blockedUserId,
        );

        if (!hasBlockedParticipant) {
          continue;
        }

        const nowIso = deps.clock().toISOString();

        const left = await deps.rooms.leaveParticipant(
          entry.room.id,
          blockedUserId,
          nowIso,
          "blocked",
        );

        if (left.ok && deps.onEvent !== undefined) {
          const activeRecipients = left.participants
            .filter(isActiveRoomParticipant)
            .map((participant) => participant.userId);

          if (activeRecipients.length > 0) {
            await deps.onEvent({
              type: "room.participant.left",
              roomId: entry.room.id,
              userId: blockedUserId,
              reason: "blocked",
              nextOwnerId: left.nextOwnerId,
              recipientIds: activeRecipients,
              occurredAt: nowIso,
            });
          }
        }
      }
    },
  };
}
