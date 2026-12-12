import * as v from "valibot";
import { CALL_STATES } from "../domain/call.js";
import { FirestoreSocialIdSchema } from "./firestore-social.schema.js";

const TimestampSchema = v.pipe(v.string(), v.isoTimestamp());

const CallEndReasonSchema = v.picklist([
  "completed",
  "cancelled",
  "declined",
  "missed",
  "blocked",
  "unfriended",
]);

export const FirestoreCallDocumentSchema = v.pipe(
  v.object({
    caller_id: FirestoreSocialIdSchema,
    callee_id: FirestoreSocialIdSchema,
    state: v.picklist(CALL_STATES),
    created_at: TimestampSchema,
    ring_expires_at: v.pipe(v.string(), v.maxLength(128)),
    ring_deadline_at: TimestampSchema,
    accepted_at: v.nullable(TimestampSchema),
    ended_at: v.nullable(TimestampSchema),
    ended_by: v.nullable(FirestoreSocialIdSchema),
    end_reason: v.nullable(CallEndReasonSchema),
  }),
  v.check(
    (doc) =>
      doc.caller_id !== doc.callee_id &&
      (doc.ended_by === null || doc.ended_by === doc.caller_id || doc.ended_by === doc.callee_id),
  ),
);

export const FirestoreActiveCallPointerSchema = v.object({ call_id: FirestoreSocialIdSchema });
export const FirestoreCallTimeSchema = TimestampSchema;

export const FirestoreCallTransitionSchema = v.object({
  callId: FirestoreSocialIdSchema,
  expectedStates: v.array(v.picklist(CALL_STATES)),
  nextState: v.picklist(CALL_STATES),
  acceptedAt: v.optional(v.nullable(TimestampSchema)),
  endedAt: v.optional(v.nullable(TimestampSchema)),
  endedBy: v.optional(v.nullable(FirestoreSocialIdSchema)),
  endReason: v.optional(v.nullable(CallEndReasonSchema)),
});

export type FirestoreCallDocument = v.InferOutput<typeof FirestoreCallDocumentSchema>;

export type FirestoreActiveCallPointer = v.InferOutput<typeof FirestoreActiveCallPointerSchema>;
