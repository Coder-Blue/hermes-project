import { describe, expect, it } from "vitest";
import {
  applyDeliveryReceipt,
  applyReadReceipt,
  compareMessagesDesc,
  decodeMessageCursor,
  encodeMessageCursor,
  getConversationPartnerId,
  isMessageBeforeCursor,
} from "../../src/domain/conversation.js";
import type { ConversationRecord, MessageRecord } from "../../src/types/domain.js";

describe("conversation domain", () => {
  it("encodes and decodes opaque (sentAt, messageId) cursors", () => {
    const cursor = {
      sentAt: "2026-06-01T10:00:02.000Z",
      messageId: "msg-42",
    };

    const encoded = encodeMessageCursor(cursor);

    expect(encoded).not.toContain("{");
    expect(decodeMessageCursor(encoded)).toEqual(cursor);
  });

  it.each([
    "",
    "not-base64!@#",
    Buffer.from("not-json", "utf8").toString("base64url"),
    Buffer.from(JSON.stringify({ sentAt: "invalid-date", messageId: "m1" }), "utf8").toString(
      "base64url",
    ),
    Buffer.from(
      JSON.stringify({ sentAt: "2026-06-01T10:00:02.000Z", messageId: "   " }),
      "utf8",
    ).toString("base64url"),
    Buffer.from(
      JSON.stringify({
        sentAt: "2026-06-01T10:00:02.000Z",
        messageId: "m1",
        extra: true,
      }),
      "utf8",
    ).toString("base64url"),
  ])("rejects malformed message cursor: %s", (rawCursor) => {
    expect(decodeMessageCursor(rawCursor)).toBeNull();
  });

  it("orders messages descending and compares equal timestamps by messageId", () => {
    const m1: MessageRecord = {
      id: "m1",
      conversationId: "conv_u1:u2",
      senderId: "u1",
      body: "a",
      sentAt: "2026-06-01T10:00:02.000Z",
      deliveredAt: null,
      readAt: null,
    };

    const m2: MessageRecord = {
      ...m1,
      id: "m2",
    };

    const mOlder: MessageRecord = {
      ...m1,
      id: "m9",
      sentAt: "2026-06-01T10:00:01.000Z",
    };

    expect([m1, mOlder, m2].toSorted(compareMessagesDesc).map((item) => item.id)).toEqual([
      "m2",
      "m1",
      "m9",
    ]);

    const cursorAtM2 = { sentAt: m2.sentAt, messageId: m2.id };
    expect(isMessageBeforeCursor(m2, cursorAtM2)).toBe(false);
    expect(isMessageBeforeCursor(m1, cursorAtM2)).toBe(true);
    expect(isMessageBeforeCursor(mOlder, cursorAtM2)).toBe(true);
  });

  it("applies delivery and read state only for the recipient", () => {
    const conversation: ConversationRecord = {
      id: "conv_u1:u2",
      friendshipId: "u1:u2",
      userLow: "u1",
      userHigh: "u2",
      createdAt: "2026-06-01T09:00:00.000Z",
      lastMessageAt: null,
    };

    expect(getConversationPartnerId(conversation, "u1")).toBe("u2");
    expect(getConversationPartnerId(conversation, "u2")).toBe("u1");
    expect(getConversationPartnerId(conversation, "u3")).toBeNull();

    const message: MessageRecord = {
      id: "m1",
      conversationId: "conv_u1:u2",
      senderId: "u1",
      body: "xin chao",
      sentAt: "2026-06-01T10:00:00.000Z",
      deliveredAt: null,
      readAt: null,
    };

    expect(applyDeliveryReceipt(message, "u1", "2026-06-01T10:00:01.000Z")).toEqual({
      ok: false,
      reason: "CANNOT_ACKNOWLEDGE_OWN_MESSAGE",
    });

    expect(applyReadReceipt(message, "u1", "2026-06-01T10:00:02.000Z")).toEqual({
      ok: false,
      reason: "CANNOT_READ_OWN_MESSAGE",
    });

    const readDirect = applyReadReceipt(message, "u2", "2026-06-01T10:00:03.000Z");

    expect(readDirect).toEqual({
      ok: true,
      changed: true,
      message: {
        ...message,
        deliveredAt: "2026-06-01T10:00:03.000Z",
        readAt: "2026-06-01T10:00:03.000Z",
      },
    });

    if (!readDirect.ok) {
      throw new Error("Expected the read receipt to apply.");
    }

    expect(applyReadReceipt(readDirect.message, "u2", "2026-06-01T10:00:04.000Z")).toEqual({
      ok: true,
      changed: false,
      message: readDirect.message,
    });

    const delivered = applyDeliveryReceipt(message, "u2", "2026-06-01T10:00:01.000Z");

    if (!delivered.ok) {
      throw new Error("Expected the delivery receipt to apply.");
    }

    expect(applyDeliveryReceipt(delivered.message, "u2", "2026-06-01T10:00:02.000Z")).toEqual({
      ok: true,
      changed: false,
      message: delivered.message,
    });
  });
});
