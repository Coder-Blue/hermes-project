import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  activeUsers,
  dataOperation,
  keyFor,
  mutate,
  noBlock,
  pairId,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { callSchema, friendshipSchema } from "./data-models.js";
import { readDocument } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { expireConnections } from "./expiration.js";

export function createCallRepository(firestore: Firestore, clock: Clock) {
  return {
    async invite(actorId: string, peerId: string, requestId: string) {
      const friendshipId = pairId(actorId, peerId);
      await expireConnections(firestore, clock, actorId);
      await expireConnections(firestore, clock, peerId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "call.invite",
        peerId,
        async (transaction) => {
          const now = validateTime(clock());
          const users = await activeUsers(transaction, firestore, [actorId, peerId], now);
          await noBlock(transaction, firestore, actorId, peerId);
          const snapshot = await transaction.get(firestore.doc(`friendships/${friendshipId}`));

          if (!snapshot.exists || !readDocument(friendshipSchema, snapshot).active)
            throw new FirebaseRepositoryError("FORBIDDEN");

          if (
            users.some((user) => user.active_call_id || user.active_spark_id || user.active_room_id)
          )
            throw new FirebaseRepositoryError("USER_BUSY");
          const id = keyFor(actorId, requestId);
          transaction.create(firestore.doc(`calls/${id}`), {
            id,
            users: [actorId, peerId],
            caller_id: actorId,
            state: "invited",
            created_at_ms: now,
            expires_at_ms: now + 30_000,
            ended_at_ms: null,
          });

          for (const user of users)
            transaction.update(firestore.doc(`users/${user.id}`), { active_call_id: id });

          return { id, outcome: "invited" };
        },
      );
    },
    async get(actorId: string, callId: string) {
      validateIds(actorId, callId);
      await expireConnections(firestore, clock, actorId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          const call = readDocument(
            callSchema,
            await transaction.get(firestore.doc(`calls/${callId}`)),
          );

          if (!call.users.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          await noBlock(transaction, firestore, ...call.users);

          const friendship = await transaction.get(
            firestore.doc(`friendships/${pairId(...call.users)}`),
          );

          if (!friendship.exists || !readDocument(friendshipSchema, friendship).active)
            throw new FirebaseRepositoryError("FORBIDDEN");

          return call;
        }),
      );
    },
    async respond(
      actorId: string,
      callId: string,
      choice: "accept" | "decline",
      requestId: string,
    ) {
      validateIds(callId);

      if (!v.safeParse(v.picklist(["accept", "decline"]), choice).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "call.respond",
        JSON.stringify([callId, choice]),
        async (transaction) => {
          const reference = firestore.doc(`calls/${callId}`);
          const call = readDocument(callSchema, await transaction.get(reference));

          if (!call.users.includes(actorId) || call.caller_id === actorId)
            throw new FirebaseRepositoryError("FORBIDDEN");

          const friendship = await transaction.get(
            firestore.doc(`friendships/${pairId(...call.users)}`),
          );

          if (!friendship.exists || !readDocument(friendshipSchema, friendship).active)
            throw new FirebaseRepositoryError("FORBIDDEN");

          if (call.state !== "invited" || call.expires_at_ms <= clock())
            throw new FirebaseRepositoryError("INVALID_STATE");
          await activeUsers(transaction, firestore, call.users, validateTime(clock()));
          await noBlock(transaction, firestore, ...call.users);
          transaction.update(reference, {
            state: choice === "accept" ? "active" : "ended",
            ended_at_ms: choice === "accept" ? null : clock(),
          });

          if (choice === "decline")
            for (const userId of call.users)
              transaction.update(firestore.doc(`users/${userId}`), { active_call_id: null });

          return { id: callId, outcome: choice === "accept" ? "active" : "ended" };
        },
      );
    },
    async end(actorId: string, callId: string, requestId: string) {
      validateIds(callId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "call.end",
        callId,
        async (transaction) => {
          const reference = firestore.doc(`calls/${callId}`);
          const call = readDocument(callSchema, await transaction.get(reference));

          if (!call.users.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");

          if (call.state === "ended") return { id: callId, outcome: "ended", changed: false };

          const users = await transaction.getAll(
            ...call.users.map((userId) => firestore.doc(`users/${userId}`)),
          );

          transaction.update(reference, {
            state: "ended",
            ended_at_ms: call.ended_at_ms ?? clock(),
          });

          for (const user of users)
            if (user.get("active_call_id") === callId)
              transaction.update(user.ref, { active_call_id: null });

          return { id: callId, outcome: "ended" };
        },
      );
    },
  };
}
