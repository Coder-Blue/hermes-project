import * as v from "valibot";
import { MAX_MESSAGE_PAGE_LIMIT } from "../domain/conversation.js";
import { SendMessageBodySchema } from "./chat.schema.js";
import { FirestoreSocialIdSchema } from "./firestore-social.schema.js";
import { FirestoreUserIdSchema } from "./firestore.schema.js";

const TimestampSchema = v.pipe(v.string(), v.isoTimestamp());

export const FirestoreMessageDocumentSchema = v.pipe(
  v.object({
    conversation_id: FirestoreSocialIdSchema,
    sender_id: FirestoreUserIdSchema,
    body: SendMessageBodySchema.entries.body,
    sent_at: TimestampSchema,
    delivered_at: v.nullable(TimestampSchema),
    read_at: v.nullable(TimestampSchema),
  }),
  v.check((doc) => doc.read_at === null || doc.delivered_at !== null),
);

export const FirestoreMessageQuerySchema = v.object({
  limit: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_MESSAGE_PAGE_LIMIT)),
  cursor: v.optional(v.object({ sentAt: TimestampSchema, messageId: FirestoreSocialIdSchema })),
});

export const FirestoreMessageReceiptSchema = v.object({
  messageIds: v.pipe(v.array(FirestoreSocialIdSchema), v.maxLength(100)),
  recipientId: FirestoreUserIdSchema,
  at: TimestampSchema,
});

export type FirestoreMessageDocument = v.InferOutput<typeof FirestoreMessageDocumentSchema>;
