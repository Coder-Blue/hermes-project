import * as v from "valibot";
import { appError } from "../../lib/app-error.js";
import {
  FirestoreMessageDocumentSchema,
  type FirestoreMessageDocument,
} from "../../schemas/firestore-chat.schema.js";
import { FirestoreSocialIdSchema } from "../../schemas/firestore-social.schema.js";
import type { MessageRecord } from "../../types/domain.js";
import type { FirestoreDocumentSnapshotLike } from "../../types/firebase.js";
import { validateConversationId } from "./social-documents.js";

export function validateMessageId(id: string): string {
  const parsed = v.safeParse(FirestoreSocialIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_MESSAGE_ID", "Mã tin nhắn không hợp lệ.");
  }

  return parsed.output;
}

export function encodeMessage(message: MessageRecord): FirestoreMessageDocument {
  validateMessageId(message.id);
  validateConversationId(message.conversationId);

  const parsed = v.safeParse(FirestoreMessageDocumentSchema, {
    conversation_id: message.conversationId,
    sender_id: message.senderId,
    body: message.body,
    sent_at: message.sentAt,
    delivered_at: message.deliveredAt,
    read_at: message.readAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_MESSAGE_DATA", "Dữ liệu tin nhắn không hợp lệ.");
  }

  return parsed.output;
}

export function decodeMessage(
  conversationId: string,
  snapshot: FirestoreDocumentSnapshotLike,
): MessageRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsedId = v.safeParse(FirestoreSocialIdSchema, snapshot.id);
  const parsed = v.safeParse(FirestoreMessageDocumentSchema, snapshot.data());

  if (!parsedId.success || !parsed.success || parsed.output.conversation_id !== conversationId) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu tin nhắn.");
  }

  const doc = parsed.output;

  return {
    id: parsedId.output,
    conversationId,
    senderId: doc.sender_id,
    body: doc.body,
    sentAt: doc.sent_at,
    deliveredAt: doc.delivered_at,
    readAt: doc.read_at,
  };
}
