import { type Firestore } from "firebase-admin/firestore";

import {
  activeUsers,
  dataOperation,
  keyFor,
  mutate,
  noBlock,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { roomSchema } from "./data-models.js";
import { readDocument } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { expireConnections } from "./expiration.js";

export function createRoomRepository(firestore: Firestore, clock: Clock) {
  return {
    async create(actorId: string, requestId: string) {
      await expireConnections(firestore, clock, actorId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "room.create",
        actorId,
        async (transaction) => {
          const users = await activeUsers(transaction, firestore, [actorId], validateTime(clock()));

          if (
            users.some((user) => user.active_room_id || user.active_spark_id || user.active_call_id)
          )
            throw new FirebaseRepositoryError("USER_BUSY");
          const id = keyFor(actorId, requestId);
          transaction.create(firestore.doc(`rooms/${id}`), {
            id,
            owner_id: actorId,
            state: "created",
            members: [actorId],
            created_at_ms: clock(),
            ended_at_ms: null,
          });
          transaction.set(firestore.doc(`room_participants/${keyFor(id, actorId)}`), {
            room_id: id,
            user_id: actorId,
            joined_at_ms: clock(),
            left_at_ms: null,
          });
          transaction.update(firestore.doc(`users/${actorId}`), { active_room_id: id });

          return { id, outcome: "created" };
        },
      );
    },
    async get(actorId: string, roomId: string) {
      validateIds(actorId, roomId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          const room = readDocument(
            roomSchema,
            await transaction.get(firestore.doc(`rooms/${roomId}`)),
          );

          if (!room.members.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));

          for (const member of room.members)
            if (member !== actorId) await noBlock(transaction, firestore, actorId, member);

          return room;
        }),
      );
    },
    async join(actorId: string, roomId: string, requestId: string) {
      validateIds(roomId);
      await expireConnections(firestore, clock, actorId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "room.join",
        roomId,
        async (transaction) => {
          const reference = firestore.doc(`rooms/${roomId}`);
          const room = readDocument(roomSchema, await transaction.get(reference));

          if (room.state === "ended") throw new FirebaseRepositoryError("INVALID_STATE");
          const users = await activeUsers(transaction, firestore, [actorId], validateTime(clock()));

          if (room.members.includes(actorId))
            return { id: roomId, outcome: "joined", changed: false };

          if (room.members.length >= 5) throw new FirebaseRepositoryError("ROOM_FULL");

          if (
            users.some((user) => user.active_room_id || user.active_spark_id || user.active_call_id)
          )
            throw new FirebaseRepositoryError("USER_BUSY");

          for (const member of room.members) await noBlock(transaction, firestore, actorId, member);
          const members = [...room.members, actorId];

          for (const member of room.members)
            transaction.set(
              firestore.doc(`room_pair_history/${keyFor(roomId, ...[actorId, member].toSorted())}`),
              { room_id: roomId, users: [actorId, member], met_at_ms: clock() },
            );
          transaction.update(reference, {
            members,
            state: members.length >= 3 ? "active" : "created",
          });
          transaction.set(firestore.doc(`room_participants/${keyFor(roomId, actorId)}`), {
            room_id: roomId,
            user_id: actorId,
            joined_at_ms: clock(),
            left_at_ms: null,
          });
          transaction.update(firestore.doc(`users/${actorId}`), { active_room_id: roomId });

          return { id: roomId, outcome: "joined" };
        },
      );
    },
    async leave(actorId: string, roomId: string, requestId: string) {
      validateIds(roomId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "room.leave",
        roomId,
        async (transaction) => {
          const reference = firestore.doc(`rooms/${roomId}`);
          const room = readDocument(roomSchema, await transaction.get(reference));

          if (!room.members.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");
          const members = room.members.filter((member) => member !== actorId);
          transaction.update(reference, {
            members,
            owner_id: room.owner_id === actorId ? (members[0] ?? actorId) : room.owner_id,
            state: members.length === 0 ? "ended" : members.length >= 3 ? "active" : "created",
            ended_at_ms: members.length === 0 ? clock() : null,
          });
          transaction.update(firestore.doc(`room_participants/${keyFor(roomId, actorId)}`), {
            left_at_ms: clock(),
          });
          transaction.update(firestore.doc(`users/${actorId}`), { active_room_id: null });

          return { id: roomId, outcome: "left" };
        },
      );
    },
    async end(actorId: string, roomId: string, requestId: string) {
      validateIds(roomId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "room.end",
        roomId,
        async (transaction) => {
          const reference = firestore.doc(`rooms/${roomId}`);
          const room = readDocument(roomSchema, await transaction.get(reference));

          if (room.owner_id !== actorId) throw new FirebaseRepositoryError("FORBIDDEN");

          if (room.state === "ended") return { id: roomId, outcome: "ended", changed: false };
          transaction.update(reference, { state: "ended", members: [], ended_at_ms: clock() });

          for (const member of room.members) {
            transaction.update(firestore.doc(`users/${member}`), { active_room_id: null });
            transaction.update(firestore.doc(`room_participants/${keyFor(roomId, member)}`), {
              left_at_ms: clock(),
            });
          }

          return { id: roomId, outcome: "ended" };
        },
      );
    },
  };
}
