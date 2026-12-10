import { type Database } from "firebase-admin/database";
import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  dataOperation,
  keyFor,
  millisecondsSchema,
  mutate,
  pairId,
  parseUser,
  validateIds,
  type Clock,
} from "./data-core.js";
import { callSchema, roomSchema, sparkSchema } from "./data-models.js";
import { pageQuery, pageResult, readDocument, type PageInput } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";
import { queueMirrorSchema } from "./queue-intents.js";

const effectSchema = v.object({
  users: v.array(userIdSchema),
  revisions: v.array(v.object({ user_id: userIdSchema, safety_version: millisecondsSchema })),
  spark_ids: v.array(userIdSchema),
  call_ids: v.array(userIdSchema),
  room_ids: v.array(userIdSchema),
});

const blockSchema = v.object({
  blocker_id: userIdSchema,
  blocked_id: userIdSchema,
  created_at_ms: millisecondsSchema,
});

export type SafetyRevision = Readonly<{ user_id: string; safety_version: number }>;

const leaseSchema = v.object({
  safety_version: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
});

export async function invalidateRealtime(
  database: Pick<Database, "ref">,
  revisions: readonly SafetyRevision[],
) {
  for (const revision of revisions) {
    validateIds(revision.user_id);
    const userKey = keyFor("realtime-user", revision.user_id);
    const queue = database.ref(`queue/${userKey}`);
    await queue.get();
    await queue.transaction((current) => {
      if (current === null) return null;
      const parsed = v.safeParse(queueMirrorSchema, current);

      return !parsed.success || parsed.output.safety_version < revision.safety_version
        ? null
        : parsed.output;
    });

    for (const collection of ["presence", "typing"]) {
      const reference = database.ref(`${collection}/${userKey}`);
      await reference.get();
      await reference.transaction((current) => {
        if (current === null) return null;
        const parsed = v.safeParse(v.record(v.string(), leaseSchema), current);

        if (!parsed.success) return null;

        const retained = Object.fromEntries(
          Object.entries(parsed.output).filter(
            ([, lease]) => lease.safety_version >= revision.safety_version,
          ),
        );

        return Object.keys(retained).length ? retained : null;
      });
    }

    await database.ref(`safety/${userKey}`).transaction((current) => {
      const parsed = v.safeParse(millisecondsSchema, current);

      return Math.max(parsed.success ? parsed.output : 0, revision.safety_version);
    });
  }
}

export async function retryRealtimeCleanup(
  firestore: Firestore,
  database: Pick<Database, "ref">,
  collection: "safety_effects" | "moderation_effects",
  limit: number,
) {
  if (
    !v.safeParse(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)), limit).success ||
    !v.safeParse(v.picklist(["safety_effects", "moderation_effects"]), collection).success
  )
    throw new FirebaseRepositoryError("INPUT_INVALID");

  return dataOperation(async () => {
    const snapshot = await firestore
      .collection(collection)
      .where("cleanup_state", "==", "pending")
      .limit(limit)
      .get();

    let completed = 0;

    for (const document of snapshot.docs) {
      const effect = readDocument(
        v.object({
          revisions: v.array(
            v.object({ user_id: userIdSchema, safety_version: millisecondsSchema }),
          ),
        }),
        document,
      );

      try {
        await invalidateRealtime(database, effect.revisions);
        await document.ref.update({ cleanup_state: "completed" });
        completed += 1;
      } catch {
        continue;
      }
    }

    return { completed, pending: snapshot.size - completed };
  });
}

export function createSafetyRepository(
  firestore: Firestore,
  database: Pick<Database, "ref">,
  clock: Clock,
) {
  return {
    async retryPendingCleanup(limit: number) {
      return retryRealtimeCleanup(firestore, database, "safety_effects", limit);
    },
    async block(actorId: string, peerId: string, requestId: string) {
      const friendshipId = pairId(actorId, peerId);

      const result = await mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "user.block",
        peerId,
        async (transaction) => {
          const users = (
            await transaction.getAll(
              firestore.doc(`users/${actorId}`),
              firestore.doc(`users/${peerId}`),
            )
          ).map(parseUser);

          const actor = users[0];
          const peer = users[1];

          if (!actor || !peer) throw new FirebaseRepositoryError("NOT_FOUND");
          const friendshipReference = firestore.doc(`friendships/${friendshipId}`);
          const conversationReference = firestore.doc(`conversations/${friendshipId}`);

          const [friendship, conversation] = await transaction.getAll(
            friendshipReference,
            conversationReference,
          );

          const sparkId =
            actor.active_spark_id && actor.active_spark_id === peer.active_spark_id
              ? actor.active_spark_id
              : null;

          const callId =
            actor.active_call_id && actor.active_call_id === peer.active_call_id
              ? actor.active_call_id
              : null;

          const roomId =
            actor.active_room_id && actor.active_room_id === peer.active_room_id
              ? actor.active_room_id
              : null;

          const spark = sparkId
            ? readDocument(
                sparkSchema,
                await transaction.get(firestore.doc(`spark_sessions/${sparkId}`)),
              )
            : null;

          const call = callId
            ? readDocument(callSchema, await transaction.get(firestore.doc(`calls/${callId}`)))
            : null;

          const room = roomId
            ? readDocument(roomSchema, await transaction.get(firestore.doc(`rooms/${roomId}`)))
            : null;

          const effects = {
            users: [actorId, peerId],
            revisions: users.map((user) => ({
              user_id: user.id,
              safety_version: user.safety_version + 1,
            })),
            spark_ids: spark ? [spark.id] : [],
            call_ids: call ? [call.id] : [],
            room_ids: room ? [room.id] : [],
          };

          const effectId = keyFor(actorId, requestId);
          transaction.set(firestore.doc(`blocks/${keyFor(actorId, peerId)}`), {
            blocker_id: actorId,
            blocked_id: peerId,
            created_at_ms: clock(),
          });
          transaction.create(firestore.doc(`safety_effects/${effectId}`), {
            ...effects,
            cleanup_state: "pending",
          });

          if (friendship?.exists)
            transaction.update(friendshipReference, { active: false, removed_at_ms: clock() });

          if (conversation?.exists) transaction.update(conversationReference, { active: false });

          for (const user of users) {
            transaction.delete(firestore.doc(`users/${user.id}/friends/${friendshipId}`));
            transaction.delete(firestore.doc(`users/${user.id}/conversations/${friendshipId}`));
            transaction.update(firestore.doc(`users/${user.id}`), {
              safety_version: user.safety_version + 1,
            });

            if (spark)
              transaction.update(firestore.doc(`users/${user.id}`), { active_spark_id: null });

            if (call)
              transaction.update(firestore.doc(`users/${user.id}`), { active_call_id: null });
          }

          if (spark)
            transaction.update(firestore.doc(`spark_sessions/${spark.id}`), {
              state: "ended",
              ended_at_ms: clock(),
              decision_deadline_ms: 0,
            });

          if (call)
            transaction.update(firestore.doc(`calls/${call.id}`), {
              state: "ended",
              ended_at_ms: clock(),
            });

          if (room) {
            const members = room.members.filter((uid) => uid !== peerId);
            transaction.update(firestore.doc(`rooms/${room.id}`), {
              members,
              owner_id: members.includes(room.owner_id) ? room.owner_id : actorId,
              state: members.length >= 3 ? "active" : "created",
            });
            transaction.update(firestore.doc(`users/${peerId}`), { active_room_id: null });
            transaction.update(firestore.doc(`room_participants/${keyFor(room.id, peerId)}`), {
              left_at_ms: clock(),
            });
          }

          return { id: effectId, outcome: "blocked" };
        },
      );

      return dataOperation(async () => {
        const effects = readDocument(
          effectSchema,
          await firestore.doc(`safety_effects/${result.id}`).get(),
        );

        let realtimeCleanupPending = false;

        try {
          await invalidateRealtime(database, effects.revisions);
          await firestore.doc(`safety_effects/${result.id}`).update({ cleanup_state: "completed" });
        } catch {
          realtimeCleanupPending = true;
        }

        return { ...result, effects, realtimeCleanupPending };
      });
    },
    async unblock(actorId: string, peerId: string, requestId: string) {
      pairId(actorId, peerId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "user.unblock",
        peerId,
        async (transaction) => {
          parseUser(await transaction.get(firestore.doc(`users/${actorId}`)));
          transaction.delete(firestore.doc(`blocks/${keyFor(actorId, peerId)}`));

          return { id: peerId, outcome: "unblocked" };
        },
      );
    },
    async listOwnBlocks(actorId: string, page: PageInput) {
      validateIds(actorId);

      return dataOperation(async () => {
        const scope = `blocks:${actorId}`;

        const query = pageQuery(
          firestore.collection("blocks").where("blocker_id", "==", actorId),
          "created_at_ms",
          page,
          scope,
        );

        return pageResult(blockSchema, (await query.get()).docs, "created_at_ms", page, scope);
      });
    },
  };
}
