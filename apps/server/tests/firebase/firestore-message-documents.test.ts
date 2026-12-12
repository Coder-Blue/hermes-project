import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { MessageRecord } from "../../src/types/domain.js";
import { decodeMessage, encodeMessage } from "../../src/repositories/firebase/message-documents.js";

const message: MessageRecord = {
  id: "m1",
  conversationId: "conv_u1:u2",
  senderId: "u1",
  body: "Xin chào",
  sentAt: "2026-06-01T10:00:00.000Z",
  deliveredAt: null,
  readAt: null,
};

describe("Firestore message documents", () => {
  it("stores validated snake_case data and derives identity from the parent and document key", () => {
    const stored = encodeMessage(message);
    expect(stored).toEqual({
      conversation_id: message.conversationId,
      sender_id: "u1",
      body: "Xin chào",
      sent_at: message.sentAt,
      delivered_at: null,
      read_at: null,
    });
    expect(
      decodeMessage(message.conversationId, {
        id: "m1",
        exists: true,
        data: () => ({ ...stored, id: "forged", senderId: "forged", private_claim: "hidden" }),
      }),
    ).toEqual(message);
  });

  it("distinguishes missing documents from corrupt records without exposing their body", () => {
    expect(
      decodeMessage(message.conversationId, { id: "m1", exists: false, data: () => undefined }),
    ).toBeNull();
    expect(() =>
      decodeMessage(message.conversationId, {
        id: "m1",
        exists: true,
        data: () => ({ body: "private-message-must-not-escape" }),
      }),
    ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA", status: 503 }));
    expect(() =>
      decodeMessage(message.conversationId, {
        id: "m1",
        exists: true,
        data: () => ({ body: "private-message-must-not-escape" }),
      }),
    ).not.toThrow("private-message-must-not-escape");
  });

  it("rejects cross-conversation storage and unsafe snapshot keys", () => {
    for (const [id, conversationId] of [
      ["m1", "another"],
      ["bad/key", message.conversationId],
    ]) {
      expect(() =>
        decodeMessage(message.conversationId, {
          id: id ?? "",
          exists: true,
          data: () => ({ ...encodeMessage(message), conversation_id: conversationId }),
        }),
      ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA" }));
    }
  });

  it.each(["", " ", "a".repeat(2001), "unsafe\u0000text"])(
    "reuses the shared message body rules",
    (body) => {
      expect(() => encodeMessage({ ...message, body })).toThrow(
        expect.objectContaining({ code: "INVALID_MESSAGE_DATA", status: 400 }),
      );
    },
  );

  it("validates timestamps and receipt consistency", () => {
    expect(() => encodeMessage({ ...message, sentAt: "not-a-date" })).toThrow();
    expect(() => encodeMessage({ ...message, readAt: message.sentAt })).toThrow();
    const acknowledged = { ...message, deliveredAt: message.sentAt, readAt: message.sentAt };
    expect(
      decodeMessage(message.conversationId, {
        id: "m1",
        exists: true,
        data: () => encodeMessage(acknowledged),
      }),
    ).toEqual(acknowledged);
  });

  it("declares the composite index used by the scoped descending message query", async () => {
    const config: unknown = JSON.parse(
      await readFile(new URL("../../../../firestore.indexes.json", import.meta.url), "utf8"),
    );

    expect(config).toMatchObject({
      indexes: expect.arrayContaining([
        {
          collectionGroup: "messages",
          queryScope: "COLLECTION",
          fields: [
            { fieldPath: "conversation_id", order: "ASCENDING" },
            { fieldPath: "sent_at", order: "DESCENDING" },
            { fieldPath: "__name__", order: "DESCENDING" },
          ],
        },
      ]),
    });
  });
});
