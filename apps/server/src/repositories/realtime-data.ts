import { type Database } from "firebase-admin/database";
import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import { chatAccess, channelPath, type ChatChannel } from "./chat.js";
import {
  activeUsers,
  dataOperation,
  keyFor,
  millisecondsSchema,
  noBlock,
  pairId,
  parseUser,
  requestIdSchema,
  requireEligible,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { dateSettingsSchema } from "./date-settings.js";
import { friendshipSchema } from "./data-models.js";
import { readDocument } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";
import { cancelIntent, enqueueIntent, queueIntentSchema } from "./queue-intents.js";

const modeSchema = v.picklist(["spark", "date"]);

const queueSchema = v.object({
  user_id: userIdSchema,
  request_id: requestIdSchema,
  mode: modeSchema,
  safety_version: millisecondsSchema,
  generation: millisecondsSchema,
  entered_at_ms: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
});

const presenceSchema = v.object({
  safety_version: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
});

export function realtimeUserKey(userId: string) {
  validateIds(userId);

  return keyFor("realtime-user", userId);
}

export function createRealtimeRepository(
  firestore: Firestore,
  database: Pick<Database, "ref">,
  clock: Clock,
) {
  async function eligible(userId: string) {
    validateIds(userId);
    const user = parseUser(await firestore.doc(`users/${userId}`).get());
    requireEligible(user);

    return user;
  }

  async function cancelQueue(actorId: string, requestId: string) {
    validateIds(actorId);

    if (!v.safeParse(requestIdSchema, requestId).success)
      throw new FirebaseRepositoryError("INPUT_INVALID");
    const result = await cancelIntent(firestore, actorId, requestId);
    let realtimeCleanupPending = false;

    try {
      const reference = database.ref(`queue/${realtimeUserKey(actorId)}`);
      await reference.get();
      await reference.transaction((current) => {
        const parsed = v.safeParse(queueSchema, current);

        return parsed.success && parsed.output.request_id !== requestId ? parsed.output : null;
      });
    } catch {
      realtimeCleanupPending = true;
    }

    return { ...result, realtimeCleanupPending };
  }

  return {
    async enqueue(actorId: string, mode: "spark" | "date", requestId: string) {
      return dataOperation(async () => {
        const intent = await enqueueIntent(firestore, clock, actorId, mode, requestId);
        const reference = database.ref(`queue/${realtimeUserKey(actorId)}`);

        const result = await reference.transaction((current) => {
          const previous = v.safeParse(queueSchema, current);

          if (previous.success && previous.output.generation > intent.generation) return undefined;

          return intent;
        });

        const latest = readDocument(
          queueIntentSchema,
          await firestore.doc(`queue_intents/${actorId}`).get(),
        );

        if (
          latest.request_id !== requestId ||
          latest.state !== "queued" ||
          latest.safety_version !== (await eligible(actorId)).safety_version
        ) {
          await cancelQueue(actorId, requestId);
          throw new FirebaseRepositoryError("INVALID_STATE");
        }

        const stored = v.safeParse(queueSchema, result.snapshot.val());

        if (!stored.success || stored.output.request_id !== requestId)
          throw new FirebaseRepositoryError("INVALID_STATE");

        return stored.output;
      });
    },
    async cancelQueue(actorId: string, requestId: string) {
      return dataOperation(() => cancelQueue(actorId, requestId));
    },
    async candidates(actorId: string, mode: "spark" | "date", limit: number, afterKey?: string) {
      validateIds(actorId);

      if (
        !v.safeParse(modeSchema, mode).success ||
        !v.safeParse(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)), limit).success
      )
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return dataOperation(async () => {
        await eligible(actorId);

        if (
          afterKey !== undefined &&
          !v.safeParse(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)), afterKey).success
        )
          throw new FirebaseRepositoryError("INPUT_INVALID");
        let query = database.ref("queue").orderByKey();

        if (afterKey) query = query.startAfter(afterKey);
        const snapshot = await query.limitToFirst(limit + 1).get();
        const keys: string[] = [];
        const entries: v.InferOutput<typeof queueSchema>[] = [];
        snapshot.forEach((child) => {
          if (child.key) keys.push(child.key);
          const parsed = v.safeParse(queueSchema, child.val());

          if (
            keys.length <= limit &&
            parsed.success &&
            child.key === realtimeUserKey(parsed.output.user_id) &&
            parsed.output.user_id !== actorId &&
            parsed.output.mode === mode
          )
            entries.push(parsed.output);
        });
        const accepted: v.InferOutput<typeof queueSchema>[] = [];

        for (const entry of entries) {
          if (entry.expires_at_ms <= clock()) {
            await cancelQueue(entry.user_id, entry.request_id);
            continue;
          }

          try {
            await firestore.runTransaction(async (transaction) => {
              const users = await activeUsers(
                transaction,
                firestore,
                [actorId, entry.user_id],
                validateTime(clock()),
              );

              const peer = users[1];

              const intent = readDocument(
                queueIntentSchema,
                await transaction.get(firestore.doc(`queue_intents/${entry.user_id}`)),
              );

              if (
                intent.state !== "queued" ||
                intent.request_id !== entry.request_id ||
                intent.generation !== entry.generation
              )
                throw new FirebaseRepositoryError("INVALID_STATE");

              if (
                !peer ||
                peer.safety_version !== entry.safety_version ||
                peer.cooldown_until_ms > clock() ||
                peer.active_spark_id ||
                peer.active_room_id ||
                peer.active_call_id
              )
                throw new FirebaseRepositoryError("INVALID_STATE");
              await noBlock(transaction, firestore, actorId, entry.user_id);

              if (mode === "date") {
                const settings = await transaction.getAll(
                  firestore.doc(`date_settings/${actorId}`),
                  firestore.doc(`date_settings/${entry.user_id}`),
                );

                if (
                  settings.some((document) => {
                    const parsed = v.safeParse(dateSettingsSchema, document.data());

                    return !parsed.success || !parsed.output.enabled;
                  })
                )
                  throw new FirebaseRepositoryError("FORBIDDEN");
              }
            });
            accepted.push(entry);
          } catch (error) {
            if (!(error instanceof FirebaseRepositoryError)) throw error;

            if (
              ![
                "BLOCKED",
                "FORBIDDEN",
                "INVALID_STATE",
                "COOLDOWN",
                "ACCOUNT_RESTRICTED",
                "AGE_GATE_REQUIRED",
                "NOT_FOUND",
              ].includes(error.code)
            )
              throw error;
          }
        }

        return {
          items: accepted,
          nextCursor: keys.length > limit ? (keys[limit - 1] ?? null) : null,
        };
      });
    },
    async heartbeat(actorId: string, connectionId: string) {
      if (!v.safeParse(requestIdSchema, connectionId).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return dataOperation(async () => {
        const user = await eligible(actorId);
        await database.ref(`presence/${realtimeUserKey(actorId)}/${connectionId}`).set({
          safety_version: user.safety_version,
          expires_at_ms: validateTime(clock()) + 30_000,
        });
      });
    },
    async disconnect(actorId: string, connectionId: string) {
      validateIds(actorId);

      if (!v.safeParse(requestIdSchema, connectionId).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return dataOperation(() =>
        database.ref(`presence/${realtimeUserKey(actorId)}/${connectionId}`).remove(),
      );
    },
    async presence(actorId: string, peerId: string) {
      const id = pairId(actorId, peerId);

      return dataOperation(async () => {
        const peer = await firestore.runTransaction(async (transaction) => {
          const users = await activeUsers(
            transaction,
            firestore,
            [actorId, peerId],
            validateTime(clock()),
          );

          await noBlock(transaction, firestore, actorId, peerId);
          const friendship = await transaction.get(firestore.doc(`friendships/${id}`));

          if (!friendship.exists || !readDocument(friendshipSchema, friendship).active)
            throw new FirebaseRepositoryError("FORBIDDEN");

          return users[1];
        });

        const connections = await database.ref(`presence/${realtimeUserKey(peerId)}`).get();
        let isOnline = false;
        connections.forEach((connection) => {
          const parsed = v.safeParse(presenceSchema, connection.val());

          if (
            parsed.success &&
            parsed.output.safety_version === peer?.safety_version &&
            parsed.output.expires_at_ms > clock()
          )
            isOnline = true;
        });

        return { isOnline };
      });
    },
    async readTyping(actorId: string, channel: ChatChannel) {
      channelPath(channel);

      return dataOperation(async () => {
        const users = await firestore.runTransaction(async (transaction) => {
          const members = await chatAccess(
            transaction,
            firestore,
            actorId,
            channel,
            validateTime(clock()),
          );

          return (
            await transaction.getAll(...members.map((id) => firestore.doc(`users/${id}`)))
          ).map(parseUser);
        });

        const typingUsers: string[] = [];

        for (const user of users) {
          if (user.id === actorId) continue;

          const snapshot = await database
            .ref(`typing/${realtimeUserKey(user.id)}/${keyFor(channel.kind, channel.id)}`)
            .get();

          const parsed = v.safeParse(presenceSchema, snapshot.val());

          if (
            parsed.success &&
            parsed.output.safety_version === user.safety_version &&
            parsed.output.expires_at_ms > clock()
          )
            typingUsers.push(user.id);
        }

        return typingUsers;
      });
    },
    async typing(actorId: string, channel: ChatChannel, isTyping: boolean) {
      channelPath(channel);

      if (!v.safeParse(v.boolean(), isTyping).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return dataOperation(async () => {
        const user = await firestore.runTransaction(async (transaction) => {
          await chatAccess(transaction, firestore, actorId, channel, validateTime(clock()));

          return parseUser(await transaction.get(firestore.doc(`users/${actorId}`)));
        });

        const reference = database.ref(
          `typing/${realtimeUserKey(actorId)}/${keyFor(channel.kind, channel.id)}`,
        );

        if (isTyping)
          await reference.set({
            safety_version: user.safety_version,
            expires_at_ms: clock() + 5000,
          });
        else await reference.remove();
      });
    },
  };
}
