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
import { callSchema, decisionSchema, friendIndexSchema, sparkSchema } from "./data-models.js";
import { pageQuery, pageResult, readDocument, type PageInput } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { claimQueue, type MatchClaim } from "./queue-intents.js";
import { expireConnections } from "./expiration.js";

export function createSparkRepository(firestore: Firestore, clock: Clock) {
  return {
    async create(actorId: string, peerId: string, requestId: string, claim: MatchClaim) {
      pairId(actorId, peerId);
      await expireConnections(firestore, clock, actorId);
      await expireConnections(firestore, clock, peerId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "spark.create",
        JSON.stringify([peerId, claim]),
        async (transaction) => {
          const now = validateTime(clock());
          const users = await activeUsers(transaction, firestore, [actorId, peerId], now);
          await noBlock(transaction, firestore, actorId, peerId);

          if (users.some((user) => user.cooldown_until_ms > now))
            throw new FirebaseRepositoryError("COOLDOWN");

          if (
            users.some((user) => user.active_spark_id || user.active_room_id || user.active_call_id)
          )
            throw new FirebaseRepositoryError("USER_BUSY");

          if (
            users.some((user) => user.last_spark_peer === (user.id === actorId ? peerId : actorId))
          )
            throw new FirebaseRepositoryError("PAIR_REPEATED");
          const consumeQueue = await claimQueue(transaction, firestore, users, claim, now);
          const id = keyFor(actorId, requestId);
          consumeQueue();
          transaction.create(firestore.doc(`spark_sessions/${id}`), {
            id,
            users: [actorId, peerId],
            state: "active",
            started_at_ms: now,
            expires_at_ms: now + 60_000,
            ended_at_ms: null,
            decision_deadline_ms: 0,
          });

          for (const user of users)
            transaction.update(firestore.doc(`users/${user.id}`), {
              active_spark_id: id,
              last_spark_peer: user.id === actorId ? peerId : actorId,
            });

          return { id, outcome: "created" };
        },
      );
    },
    async get(actorId: string, sparkId: string) {
      validateIds(actorId, sparkId);
      await expireConnections(firestore, clock, actorId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          const spark = readDocument(
            sparkSchema,
            await transaction.get(firestore.doc(`spark_sessions/${sparkId}`)),
          );

          if (!spark.users.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          await noBlock(transaction, firestore, ...spark.users);

          return spark;
        }),
      );
    },
    async end(actorId: string, sparkId: string, requestId: string) {
      validateIds(sparkId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "spark.end",
        sparkId,
        async (transaction) => {
          const reference = firestore.doc(`spark_sessions/${sparkId}`);
          const spark = readDocument(sparkSchema, await transaction.get(reference));

          if (!spark.users.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");

          const users = await transaction.getAll(
            ...spark.users.map((uid) => firestore.doc(`users/${uid}`)),
          );

          if (spark.state !== "ended") {
            const now = validateTime(clock());
            transaction.create(firestore.doc(`users/${actorId}/spark_exits/${sparkId}`), {
              spark_id: sparkId,
              user_id: actorId,
              elapsed_ms: Math.max(0, Math.min(now, spark.expires_at_ms) - spark.started_at_ms),
              left_at_ms: Math.min(now, spark.expires_at_ms),
            });
            transaction.update(reference, {
              state: "ended",
              ended_at_ms: Math.min(now, spark.expires_at_ms),
              decision_deadline_ms: Math.min(now, spark.expires_at_ms) + 60_000,
            });

            for (const user of users)
              if (user.get("active_spark_id") === sparkId)
                transaction.update(user.ref, { active_spark_id: null });
          }

          return { id: sparkId, outcome: "ended", changed: spark.state !== "ended" };
        },
      );
    },
    async decide(
      actorId: string,
      sparkId: string,
      choice: "accept" | "decline",
      requestId: string,
    ) {
      validateIds(sparkId);
      await expireConnections(firestore, clock, actorId);

      if (!v.safeParse(v.picklist(["accept", "decline"]), choice).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "spark.decide",
        JSON.stringify([sparkId, choice]),
        async (transaction) => {
          const spark = readDocument(
            sparkSchema,
            await transaction.get(firestore.doc(`spark_sessions/${sparkId}`)),
          );

          if (!spark.users.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");
          const now = validateTime(clock());

          if (spark.state !== "ended") throw new FirebaseRepositoryError("INVALID_STATE");

          if (now >= spark.decision_deadline_ms)
            throw new FirebaseRepositoryError("DECISION_EXPIRED");
          await activeUsers(transaction, firestore, spark.users, now);
          await noBlock(transaction, firestore, ...spark.users);
          const ownReference = firestore.doc(`spark_decisions/${keyFor(sparkId, actorId)}`);
          const peerId = spark.users[0] === actorId ? spark.users[1] : spark.users[0];

          const [own, peer] = await transaction.getAll(
            ownReference,
            firestore.doc(`spark_decisions/${keyFor(sparkId, peerId)}`),
          );

          if (!own || !peer) throw new FirebaseRepositoryError("DATA_INVALID");

          if (own.exists && readDocument(decisionSchema, own).choice !== choice)
            throw new FirebaseRepositoryError("INVALID_STATE");
          const friendshipId = pairId(...spark.users);
          const friendshipReference = firestore.doc(`friendships/${friendshipId}`);
          const existingFriendship = await transaction.get(friendshipReference);

          const mutual =
            choice === "accept" &&
            peer.exists &&
            readDocument(decisionSchema, peer).choice === "accept";

          if (!own.exists)
            transaction.create(ownReference, {
              spark_id: sparkId,
              user_id: actorId,
              choice,
              decided_at_ms: now,
            });

          const createsFriendship = mutual && !own.exists && !existingFriendship.get("active");

          if (createsFriendship) {
            transaction.set(friendshipReference, {
              id: friendshipId,
              users: spark.users,
              active: true,
              created_at_ms: now,
              removed_at_ms: null,
            });
            transaction.set(firestore.doc(`conversations/${friendshipId}`), {
              id: friendshipId,
              users: spark.users,
              active: true,
              last_message_at_ms: now,
            });

            for (const userId of spark.users) {
              const other = userId === actorId ? peerId : actorId;
              transaction.set(firestore.doc(`users/${userId}/friends/${friendshipId}`), {
                id: friendshipId,
                peer_id: other,
                conversation_id: friendshipId,
                created_at_ms: now,
              });
              transaction.set(firestore.doc(`users/${userId}/conversations/${friendshipId}`), {
                id: friendshipId,
                peer_id: other,
                last_message_at_ms: now,
              });
            }
          }

          const connected =
            mutual && (createsFriendship || existingFriendship.get("active") === true);

          return {
            id: connected ? friendshipId : sparkId,
            outcome: connected ? "connected" : "pending",
            changed: connected ? createsFriendship : !own.exists,
          };
        },
      );
    },
    async listFriends(actorId: string, page: PageInput) {
      validateIds(actorId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const scope = `friends:${actorId}`;

          const query = pageQuery(
            firestore.collection(`users/${actorId}/friends`),
            "created_at_ms",
            page,
            scope,
          );

          return pageResult(
            friendIndexSchema,
            (await transaction.get(query)).docs,
            "created_at_ms",
            page,
            scope,
          );
        }),
      );
    },
    async removeFriend(actorId: string, peerId: string, requestId: string) {
      const id = pairId(actorId, peerId);

      const result = await mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "friend.remove",
        peerId,
        async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const reference = firestore.doc(`friendships/${id}`);
          const snapshot = await transaction.get(reference);

          if (!snapshot.exists) throw new FirebaseRepositoryError("NOT_FOUND");

          const users = await transaction.getAll(
            firestore.doc(`users/${actorId}`),
            firestore.doc(`users/${peerId}`),
          );

          const activeCallId = users[0]?.get("active_call_id");

          const sharedCall =
            activeCallId && activeCallId === users[1]?.get("active_call_id")
              ? readDocument(
                  callSchema,
                  await transaction.get(firestore.doc(`calls/${activeCallId}`)),
                )
              : null;

          transaction.create(firestore.doc(`friendship_effects/${keyFor(actorId, requestId)}`), {
            call_ids: sharedCall ? [sharedCall.id] : [],
          });
          transaction.update(reference, { active: false, removed_at_ms: clock() });
          transaction.update(firestore.doc(`conversations/${id}`), { active: false });

          for (const userId of [actorId, peerId]) {
            transaction.delete(firestore.doc(`users/${userId}/friends/${id}`));
            transaction.delete(firestore.doc(`users/${userId}/conversations/${id}`));

            if (sharedCall)
              transaction.update(firestore.doc(`users/${userId}`), { active_call_id: null });
          }

          if (sharedCall)
            transaction.update(firestore.doc(`calls/${sharedCall.id}`), {
              state: "ended",
              ended_at_ms: clock(),
            });

          return {
            id,
            outcome: "removed",
            changed: snapshot.get("active") === true || sharedCall !== null,
          };
        },
      );

      return dataOperation(async () => ({
        ...result,
        effects: readDocument(
          v.object({ call_ids: v.array(v.string()) }),
          await firestore.doc(`friendship_effects/${keyFor(actorId, requestId)}`).get(),
        ),
      }));
    },
  };
}
