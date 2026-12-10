import * as v from "valibot";

import { millisecondsSchema } from "./data-core.js";
import { userIdSchema } from "./profiles.js";

export const sparkSchema = v.object({
  id: userIdSchema,
  users: v.tuple([userIdSchema, userIdSchema]),
  state: v.picklist(["active", "ended"]),
  started_at_ms: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
  ended_at_ms: v.nullable(millisecondsSchema),
  decision_deadline_ms: millisecondsSchema,
});

export const decisionSchema = v.object({
  spark_id: userIdSchema,
  user_id: userIdSchema,
  choice: v.picklist(["accept", "decline"]),
  decided_at_ms: millisecondsSchema,
});

export const friendshipSchema = v.object({
  id: userIdSchema,
  users: v.tuple([userIdSchema, userIdSchema]),
  active: v.boolean(),
  created_at_ms: millisecondsSchema,
  removed_at_ms: v.nullable(millisecondsSchema),
});

export const friendIndexSchema = v.object({
  id: userIdSchema,
  peer_id: userIdSchema,
  conversation_id: userIdSchema,
  created_at_ms: millisecondsSchema,
});

export const conversationSchema = v.object({
  id: userIdSchema,
  users: v.tuple([userIdSchema, userIdSchema]),
  active: v.boolean(),
  last_message_at_ms: millisecondsSchema,
});

export const conversationIndexSchema = v.object({
  id: userIdSchema,
  peer_id: userIdSchema,
  last_message_at_ms: millisecondsSchema,
});

export const roomSchema = v.object({
  id: userIdSchema,
  owner_id: userIdSchema,
  state: v.picklist(["created", "active", "ended"]),
  members: v.pipe(
    v.array(userIdSchema),
    v.maxLength(5),
    v.check((members) => new Set(members).size === members.length),
  ),
  created_at_ms: millisecondsSchema,
  ended_at_ms: v.nullable(millisecondsSchema),
});

export const messageSchema = v.object({
  id: userIdSchema,
  sender_id: userIdSchema,
  body: v.pipe(v.string(), v.minLength(1), v.maxLength(2000)),
  sent_at_ms: millisecondsSchema,
});

export const receiptSchema = v.object({
  message_id: userIdSchema,
  sent_at_ms: millisecondsSchema,
  updated_at_ms: millisecondsSchema,
});

export const callSchema = v.object({
  id: userIdSchema,
  users: v.tuple([userIdSchema, userIdSchema]),
  caller_id: userIdSchema,
  state: v.picklist(["invited", "active", "ended"]),
  created_at_ms: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
  ended_at_ms: v.nullable(millisecondsSchema),
});

export const reportSchema = v.object({
  id: userIdSchema,
  reporter_id: userIdSchema,
  reported_id: userIdSchema,
  context_kind: v.picklist(["spark", "room", "conversation"]),
  context_id: userIdSchema,
  category: v.picklist(["harassment", "sexual_content", "minor", "scam", "hate", "other"]),
  description: v.pipe(v.string(), v.maxLength(2000)),
  priority: v.picklist(["normal", "high"]),
  status: v.picklist(["pending", "reviewed"]),
  created_at_ms: millisecondsSchema,
});
