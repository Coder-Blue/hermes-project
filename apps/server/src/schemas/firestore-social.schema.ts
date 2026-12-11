import * as v from "valibot";
import { REPORT_CATEGORIES } from "../domain/social.js";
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

export const REPORT_STATUSES = ["open", "reviewing", "resolved", "dismissed"] as const;

export const FirestoreSocialIdSchema = v.pipe(
  FirestoreUserIdSchema,
  v.check((id) => !hasControlCharacter(id)),
);

export const FirestoreFriendshipDocumentSchema = v.pipe(
  v.object({
    user_low: FirestoreUserIdSchema,
    user_high: FirestoreUserIdSchema,
    created_at: v.pipe(v.string(), v.isoTimestamp()),
    removed_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
  }),
  v.check((doc) => doc.user_low < doc.user_high),
);

export const FirestoreBlockDocumentSchema = v.pipe(
  v.object({
    blocker_id: FirestoreUserIdSchema,
    blocked_id: FirestoreUserIdSchema,
    created_at: v.pipe(v.string(), v.isoTimestamp()),
  }),
  v.check((doc) => doc.blocker_id !== doc.blocked_id),
);

export const FirestoreConversationDocumentSchema = v.pipe(
  v.object({
    friendship_id: FirestoreSocialIdSchema,
    user_low: FirestoreUserIdSchema,
    user_high: FirestoreUserIdSchema,
    created_at: v.pipe(v.string(), v.isoTimestamp()),
    last_message_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
  }),
  v.check((doc) => doc.user_low < doc.user_high),
);

export const FirestoreConversationFriendshipLockSchema = v.object({
  conversation_id: FirestoreSocialIdSchema,
});

export const FirestoreReportDocumentSchema = v.pipe(
  v.object({
    reporter_id: FirestoreUserIdSchema,
    reported_user_id: FirestoreUserIdSchema,
    spark_id: v.nullable(FirestoreSocialIdSchema),
    category: v.picklist(REPORT_CATEGORIES),
    description: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(1000)),
    status: v.picklist(REPORT_STATUSES),
    created_at: v.pipe(v.string(), v.isoTimestamp()),
  }),
  v.check((doc) => doc.reporter_id !== doc.reported_user_id),
);

export type FirestoreFriendshipDocument = v.InferOutput<typeof FirestoreFriendshipDocumentSchema>;

export type FirestoreBlockDocument = v.InferOutput<typeof FirestoreBlockDocumentSchema>;

export type FirestoreConversationDocument = v.InferOutput<
  typeof FirestoreConversationDocumentSchema
>;

export type FirestoreConversationFriendshipLock = v.InferOutput<
  typeof FirestoreConversationFriendshipLockSchema
>;

export type FirestoreReportDocument = v.InferOutput<typeof FirestoreReportDocumentSchema>;
