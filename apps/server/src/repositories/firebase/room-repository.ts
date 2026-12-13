import { readFirestoreRoom, writeFirestoreRoom, sortRoomParticipants } from "./room-storage.js";
import { planRoomLeave } from "./room-transitions.js";
import { decodeBlock, makeBlockDocumentId } from "./social-documents.js";
import {
  evaluateRoomJoin,
  isActiveRoomParticipant,
  resolveRoomStateForParticipantCount,
} from "../../domain/room.js";
import { appError } from "../../lib/app-error.js";
import type { RoomParticipantRecord, RoomRecord } from "../../types/domain.js";
import type {
  RoomFirestoreClient,
  RoomFirestoreDocRefLike,
  RoomFirestoreQueryLike,
} from "../../types/firebase-room.js";
import type {
  EndRoomRepoResult,
  JoinRoomRepoResult,
  LeaveRoomRepoResult,
  RoomRepository,
} from "../../types/repositories.js";
import { withFirestoreBoundary } from "./firestore-boundary.js";
import {
  decodeRoomMembership,
  encodeRoom,
  encodeRoomParticipant,
  validateRoomId,
  validateRoomTimestamp,
  validateRoomUserId,
} from "./room-documents.js";

export type {
  RoomFirestoreClient,
  RoomFirestoreDocRefLike,
  RoomFirestoreQueryLike,
} from "../../types/firebase-room.js";

export function createFirestoreRoomRepository<
  TRef extends RoomFirestoreDocRefLike,
  TQuery extends RoomFirestoreQueryLike,
>(db: RoomFirestoreClient<TRef, TQuery>): RoomRepository {
  async function findById(rawRoomId: string) {
    const roomId = validateRoomId(rawRoomId);

    return withFirestoreBoundary(() =>
      db.runTransaction((transaction) => readFirestoreRoom(db, transaction, roomId)),
    );
  }

  return {
    async create(room: RoomRecord, owner: RoomParticipantRecord) {
      const encoded = encodeRoom(room);
      encodeRoomParticipant(owner);

      if (
        room.ownerId !== owner.userId ||
        room.id !== owner.roomId ||
        owner.role !== "owner" ||
        owner.leftAt !== null ||
        room.state !== "created" ||
        encoded.max_participants < 3
      ) {
        throw appError(400, "INVALID_ROOM_DATA", "Dữ liệu chủ phòng không hợp lệ.");
      }

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction) => {
          const existing = await readFirestoreRoom(db, transaction, room.id);

          if (existing !== null) {
            return existing;
          }

          const entry = {
            room: { ...room, maxParticipants: encoded.max_participants },
            participants: [{ ...owner }],
          };

          writeFirestoreRoom(db, transaction, entry);

          return entry;
        }),
      );
    },

    findById,

    async listActiveByUserId(rawUserId: string) {
      const userId = validateRoomUserId(rawUserId);

      return withFirestoreBoundary(async () => {
        const memberships = await db.collection(`room_memberships/${userId}/rooms`).get();

        const rooms = await Promise.all(
          memberships.docs.map((doc) => findById(decodeRoomMembership(doc))),
        );

        return rooms
          .flatMap((entry) =>
            entry !== null &&
            entry.room.state !== "ended" &&
            entry.participants.some(
              (participant) =>
                participant.userId === userId && isActiveRoomParticipant(participant),
            )
              ? [entry]
              : [],
          )
          .toSorted(
            (a, b) =>
              b.room.createdAt.localeCompare(a.room.createdAt) ||
              a.room.id.localeCompare(b.room.id),
          );
      });
    },

    async joinParticipant(
      rawRoomId: string,
      rawUserId: string,
      joinedAt: string,
    ): Promise<JoinRoomRepoResult> {
      const roomId = validateRoomId(rawRoomId);
      const userId = validateRoomUserId(rawUserId);
      validateRoomTimestamp(joinedAt);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<JoinRoomRepoResult> => {
          const entry = await readFirestoreRoom(db, transaction, roomId);

          if (entry === null) {
            return { ok: false, reason: "ROOM_NOT_FOUND" };
          }

          const evaluation = evaluateRoomJoin({ ...entry, userId });

          if (!evaluation.ok) {
            return evaluation;
          }

          for (const existing of entry.participants) {
            if (!isActiveRoomParticipant(existing) || existing.userId === userId) {
              continue;
            }

            const [forward, backward] = await Promise.all([
              transaction.get(db.doc(`blocks/${makeBlockDocumentId(userId, existing.userId)}`)),
              transaction.get(db.doc(`blocks/${makeBlockDocumentId(existing.userId, userId)}`)),
            ]);

            if (decodeBlock(forward) !== null || decodeBlock(backward) !== null) {
              throw appError(403, "ROOM_BLOCKED_CONFLICT", "Không thể tham gia phòng này.");
            }
          }

          if (evaluation.alreadyJoined) {
            return { ok: true, alreadyJoined: true, ...entry };
          }

          const participant: RoomParticipantRecord = {
            roomId,
            userId,
            role: entry.room.ownerId === userId ? "owner" : "member",
            joinedAt,
            leftAt: null,
            leaveReason: null,
          };

          const participants = sortRoomParticipants([
            ...entry.participants.filter((item) => item.userId !== userId),
            participant,
          ]);

          const room = {
            ...entry.room,
            state: resolveRoomStateForParticipantCount(
              entry.room.state,
              participants.filter(isActiveRoomParticipant).length,
            ),
          };

          writeFirestoreRoom(db, transaction, { room, participants }, entry);

          return { ok: true, alreadyJoined: false, room, participants };
        }),
      );
    },

    async leaveParticipant(
      rawRoomId: string,
      rawUserId: string,
      leftAt: string,
      reason = "left",
    ): Promise<LeaveRoomRepoResult> {
      const roomId = validateRoomId(rawRoomId);
      const userId = validateRoomUserId(rawUserId);
      validateRoomTimestamp(leftAt);

      if (reason !== "left" && reason !== "blocked") {
        throw appError(400, "INVALID_ROOM_PARTICIPANT_DATA", "Lý do rời phòng không hợp lệ.");
      }

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<LeaveRoomRepoResult> => {
          const entry = await readFirestoreRoom(db, transaction, roomId);

          if (entry === null) {
            return { ok: false, reason: "ROOM_NOT_FOUND" };
          }

          const plan = planRoomLeave(entry, userId, leftAt, reason);

          if (!plan.ok) {
            return plan;
          }

          writeFirestoreRoom(db, transaction, plan, entry);

          return plan;
        }),
      );
    },

    async endRoom(
      rawRoomId: string,
      rawActorId: string,
      endedAt: string,
    ): Promise<EndRoomRepoResult> {
      const roomId = validateRoomId(rawRoomId);
      const actorId = validateRoomUserId(rawActorId);
      validateRoomTimestamp(endedAt);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<EndRoomRepoResult> => {
          const entry = await readFirestoreRoom(db, transaction, roomId);

          if (entry === null) {
            return { ok: false, reason: "ROOM_NOT_FOUND" };
          }

          if (entry.room.state === "ended") {
            return { ok: false, reason: "ROOM_ENDED" };
          }

          if (entry.room.ownerId !== actorId) {
            return { ok: false, reason: "NOT_ROOM_OWNER" };
          }

          const evictedUserIds = entry.participants
            .filter(isActiveRoomParticipant)
            .map((participant) => participant.userId);

          const participants: RoomParticipantRecord[] = entry.participants.map((participant) =>
            isActiveRoomParticipant(participant)
              ? { ...participant, leftAt: endedAt, leaveReason: "room_ended" }
              : participant,
          );

          const room: RoomRecord = { ...entry.room, state: "ended", endedAt, endedBy: actorId };
          writeFirestoreRoom(db, transaction, { room, participants }, entry);

          return { ok: true, room, participants, evictedUserIds };
        }),
      );
    },
  };
}
