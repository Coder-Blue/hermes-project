import * as v from "valibot";
import type { ConversationRecord, MessageCursor, MessageRecord } from "../types/domain.js";

export type { ConversationRecord, MessageCursor, MessageRecord };

export const DEFAULT_MESSAGE_PAGE_LIMIT = 30;
export const MAX_MESSAGE_PAGE_LIMIT = 100;

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

const MessageCursorPayloadSchema = v.strictObject({
  sentAt: v.pipe(v.string(), v.isoTimestamp()),
  messageId: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128)),
});

export function encodeMessageCursor(cursor: MessageCursor): string {
  const payload = JSON.stringify({
    sentAt: cursor.sentAt,
    messageId: cursor.messageId,
  });

  return Buffer.from(payload, "utf8").toString("base64url");
}

export function decodeMessageCursor(rawCursor: string): MessageCursor | null {
  if (!BASE64URL_PATTERN.test(rawCursor)) {
    return null;
  }

  let parsedJson: unknown;

  try {
    const decoded = Buffer.from(rawCursor, "base64url").toString("utf8");
    parsedJson = JSON.parse(decoded);
  } catch {
    return null;
  }

  const parsed = v.safeParse(MessageCursorPayloadSchema, parsedJson);

  if (!parsed.success) {
    return null;
  }

  return parsed.output;
}

export function compareMessagesDesc(left: MessageRecord, right: MessageRecord): number {
  const sentOrder = right.sentAt.localeCompare(left.sentAt);

  if (sentOrder !== 0) {
    return sentOrder;
  }

  return right.id.localeCompare(left.id);
}

export function isMessageBeforeCursor(message: MessageRecord, cursor: MessageCursor): boolean {
  const sentOrder = message.sentAt.localeCompare(cursor.sentAt);

  if (sentOrder < 0) {
    return true;
  }

  if (sentOrder > 0) {
    return false;
  }

  return message.id.localeCompare(cursor.messageId) < 0;
}

export function getConversationPartnerId(
  conversation: ConversationRecord,
  userId: string,
): string | null {
  if (conversation.userLow === userId) {
    return conversation.userHigh;
  }

  if (conversation.userHigh === userId) {
    return conversation.userLow;
  }

  return null;
}

export type ApplyDeliveryOutcome =
  | { ok: true; message: MessageRecord; changed: boolean }
  | { ok: false; reason: "CANNOT_ACKNOWLEDGE_OWN_MESSAGE" };

export function applyDeliveryReceipt(
  message: MessageRecord,
  recipientId: string,
  deliveredAt: string,
): ApplyDeliveryOutcome {
  if (message.senderId === recipientId) {
    return { ok: false, reason: "CANNOT_ACKNOWLEDGE_OWN_MESSAGE" };
  }

  if (message.deliveredAt !== null) {
    return { ok: true, message: { ...message }, changed: false };
  }

  return {
    ok: true,
    message: {
      ...message,
      deliveredAt,
    },
    changed: true,
  };
}

export type ApplyReadOutcome =
  | { ok: true; message: MessageRecord; changed: boolean }
  | { ok: false; reason: "CANNOT_READ_OWN_MESSAGE" };

export function applyReadReceipt(
  message: MessageRecord,
  recipientId: string,
  readAt: string,
): ApplyReadOutcome {
  if (message.senderId === recipientId) {
    return { ok: false, reason: "CANNOT_READ_OWN_MESSAGE" };
  }

  if (message.readAt !== null) {
    return { ok: true, message: { ...message }, changed: false };
  }

  return {
    ok: true,
    message: {
      ...message,
      deliveredAt: message.deliveredAt ?? readAt,
      readAt,
    },
    changed: true,
  };
}
