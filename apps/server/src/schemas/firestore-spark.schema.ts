import * as v from "valibot";
import { FirestoreUserIdSchema } from "./firestore.schema.js";

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint !== undefined && (codePoint <= 0x1f || codePoint === 0x7f)) {
      return true;
    }
  }

  return false;
}

export const MAX_DECISION_WINDOW_SECONDS = 86_400;

export const FirestoreSparkIdSchema = v.pipe(
  FirestoreUserIdSchema,
  v.check((id) => !hasControlCharacter(id)),
);

export const DecisionWindowSecondsSchema = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(1),
  v.maxValue(MAX_DECISION_WINDOW_SECONDS),
);

export const SPARK_STATES = ["matched", "active", "ended", "cancelled"] as const;
export const DECISION_CHOICES = ["accept", "decline"] as const;

export const FirestoreSparkDocumentSchema = v.pipe(
  v.object({
    user_a: FirestoreUserIdSchema,
    user_b: FirestoreUserIdSchema,
    date_mode: v.boolean(),
    state: v.picklist(SPARK_STATES),
    created_at: v.pipe(v.string(), v.isoTimestamp()),
    ended_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
    ended_by: v.nullable(FirestoreUserIdSchema),
    end_reason: v.nullable(v.pipe(v.string(), v.minLength(1), v.maxLength(128))),
    decision_deadline_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
  }),
  v.check((doc) => {
    if (doc.user_a === doc.user_b) {
      return false;
    }

    if (doc.state === "matched" || doc.state === "active") {
      return (
        doc.ended_at === null &&
        doc.ended_by === null &&
        doc.end_reason === null &&
        doc.decision_deadline_at === null
      );
    }

    if (doc.state === "ended") {
      return (
        doc.ended_at !== null &&
        doc.decision_deadline_at !== null &&
        Date.parse(doc.decision_deadline_at) > Date.parse(doc.ended_at)
      );
    }

    return doc.decision_deadline_at === null;
  }),
);

export const FirestoreActiveSparkPointerSchema = v.object({
  spark_id: FirestoreSparkIdSchema,
});

export const FirestoreDecisionDocumentSchema = v.object({
  spark_id: FirestoreSparkIdSchema,
  user_id: FirestoreUserIdSchema,
  decision: v.picklist(DECISION_CHOICES),
  decided_at: v.pipe(v.string(), v.isoTimestamp()),
});

export type FirestoreSparkDocument = v.InferOutput<typeof FirestoreSparkDocumentSchema>;

export type FirestoreActiveSparkPointer = v.InferOutput<typeof FirestoreActiveSparkPointerSchema>;

export type FirestoreDecisionDocument = v.InferOutput<typeof FirestoreDecisionDocumentSchema>;
