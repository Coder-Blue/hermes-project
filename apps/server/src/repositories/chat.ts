import { type Firestore, type Transaction } from "firebase-admin/firestore";
import * as v from "valibot";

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
import {
  conversationIndexSchema,
  conversationSchema,
  messageSchema,
  receiptSchema,
  roomSchema,
  sparkSchema,
} from "./data-models.js";
import { pageQuery, pageResult, readDocument, type PageInput } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";

export const channelSchema = v.strictObject({
  kind: v.picklist(["direct", "room", "spark"]),
  id: userIdSchema,
});

export type ChatChannel = Readonly<v.InferInput<typeof channelSchema>>;

export async function chatAccess(
  transaction: Transaction,
  firestore: Firestore,
  actorId: string,
  channel: ChatChannel,
  nowMilliseconds: number,
) {
  validateIds(actorId);

  if (!v.safeParse(channelSchema, channel).success)
    throw new FirebaseRepositoryError("INPUT_INVALID");
  await activeUsers(transaction, firestore, [actorId], nowMilliseconds);

  if (channel.kind === "spark") {
    const spark = readDocument(
      sparkSchema,
      await transaction.get(firestore.doc(`spark_sessions/${channel.id}`)),
    );

    if (!spark.users.includes(actorId)) throw new FirebaseRepositoryError("FORBIDDEN");

    if (spark.state !== "active" || spark.expires_at_ms <= nowMilliseconds)
      throw new FirebaseRepositoryError("INVALID_STATE");
    await activeUsers(transaction, firestore, spark.users, nowMilliseconds);
    await noBlock(transaction, firestore, ...spark.users);

    return spark.users;
  }

  if (channel.kind === "direct") {
    const conversation = readDocument(
      conversationSchema,
      await transaction.get(firestore.doc(`conversations/${channel.id}`)),
    );

    if (!conversation.active || !conversation.users.includes(actorId))
      throw new FirebaseRepositoryError("FORBIDDEN");
    await activeUsers(transaction, firestore, conversation.users, nowMilliseconds);
    await noBlock(transaction, firestore, ...conversation.users);

    return conversation.users;
  }

  const room = readDocument(
    roomSchema,
    await transaction.get(firestore.doc(`rooms/${channel.id}`)),
  );

  if (room.state === "ended" || !room.members.includes(actorId))
    throw new FirebaseRepositoryError("FORBIDDEN");

  for (const peer of room.members)
    if (peer !== actorId) await noBlock(transaction, firestore, actorId, peer);

  return room.members;
}

export function channelPath(channel: ChatChannel) {
  if (!v.safeParse(channelSchema, channel).success)
    throw new FirebaseRepositoryError("INPUT_INVALID");

  return `${channel.kind === "direct" ? "conversations" : channel.kind === "room" ? "rooms" : "spark_sessions"}/${channel.id}`;
}

export function createChatRepository(firestore: Firestore, clock: Clock) {
  return {
    async send(actorId: string, channel: ChatChannel, body: string, requestId: string) {
      const parsed = v.safeParse(
        v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000)),
        body,
      );

      if (!parsed.success) throw new FirebaseRepositoryError("INPUT_INVALID");
      const path = channelPath(channel);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "message.send",
        JSON.stringify([channel, parsed.output]),
        async (transaction) => {
          const now = validateTime(clock());
          const members = await chatAccess(transaction, firestore, actorId, channel, now);
          const id = keyFor(actorId, requestId);
          transaction.create(firestore.doc(`${path}/messages/${id}`), {
            id,
            sender_id: actorId,
            body: parsed.output,
            sent_at_ms: now,
          });
          transaction.update(firestore.doc(path), { last_message_at_ms: now });

          if (channel.kind === "direct") {
            for (const member of members)
              transaction.update(firestore.doc(`users/${member}/conversations/${channel.id}`), {
                last_message_at_ms: now,
              });
          }

          return { id, outcome: "sent" };
        },
      );
    },
    async history(actorId: string, channel: ChatChannel, page: PageInput) {
      const path = channelPath(channel);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await chatAccess(transaction, firestore, actorId, channel, validateTime(clock()));
          const scope = `messages:${path}`;

          const query = pageQuery(
            firestore.collection(`${path}/messages`),
            "sent_at_ms",
            page,
            scope,
          );

          return pageResult(
            messageSchema,
            (await transaction.get(query)).docs,
            "sent_at_ms",
            page,
            scope,
          );
        }),
      );
    },
    async receipt(
      actorId: string,
      channel: ChatChannel,
      messageId: string,
      kind: "read" | "delivered",
      requestId: string,
    ) {
      validateIds(messageId);

      if (!v.safeParse(v.picklist(["read", "delivered"]), kind).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");
      const path = channelPath(channel);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        `message.${kind}`,
        JSON.stringify([channel, messageId]),
        async (transaction) => {
          await chatAccess(transaction, firestore, actorId, channel, validateTime(clock()));

          const message = readDocument(
            messageSchema,
            await transaction.get(firestore.doc(`${path}/messages/${messageId}`)),
          );

          const reference = firestore.doc(`${path}/${kind}_receipts/${actorId}`);
          const snapshot = await transaction.get(reference);
          const previous = snapshot.exists ? readDocument(receiptSchema, snapshot) : null;

          if (
            !previous ||
            message.sent_at_ms > previous.sent_at_ms ||
            (message.sent_at_ms === previous.sent_at_ms && messageId > previous.message_id)
          )
            transaction.set(reference, {
              message_id: messageId,
              sent_at_ms: message.sent_at_ms,
              updated_at_ms: clock(),
            });

          return { id: messageId, outcome: kind };
        },
      );
    },
    async listConversations(actorId: string, page: PageInput) {
      validateIds(actorId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const scope = `conversations:${actorId}`;

          const query = pageQuery(
            firestore.collection(`users/${actorId}/conversations`),
            "last_message_at_ms",
            page,
            scope,
          );

          return pageResult(
            conversationIndexSchema,
            (await transaction.get(query)).docs,
            "last_message_at_ms",
            page,
            scope,
          );
        }),
      );
    },
  };
}
