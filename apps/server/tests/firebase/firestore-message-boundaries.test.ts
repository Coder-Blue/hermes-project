import { Firestore } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createFirestoreMessageRepository } from "../../src/repositories/firebase/message-repository.js";

const db = new Firestore({ projectId: "demo-hermes", host: "127.0.0.1:8080", ssl: false });
const messages = createFirestoreMessageRepository(db);
const at = "2026-06-01T00:00:00.000Z";

const message = {
  id: "m1",
  conversationId: "conv",
  senderId: "u1",
  body: "hello",
  sentAt: at,
  deliveredAt: null,
  readAt: null,
};

afterAll(() => db.terminate());

describe("Firestore message boundaries", () => {
  it.each(["", ".", "..", "bad/path", "__reserved__", "a".repeat(129), "bad\nkey"])(
    "rejects unsafe message and conversation ids before I/O",
    async (id) => {
      const transaction = vi.spyOn(db, "runTransaction");
      const getAll = vi.spyOn(db, "getAll");
      await expect(messages.findById("conv", id)).rejects.toMatchObject({
        code: "INVALID_MESSAGE_ID",
      });
      await expect(messages.findByIds("conv", ["m1", id])).rejects.toMatchObject({
        code: "INVALID_MESSAGE_ID",
      });
      await expect(messages.findById(id, "m1")).rejects.toMatchObject({
        code: "INVALID_CONVERSATION_ID",
      });
      await expect(messages.create({ ...message, id })).rejects.toMatchObject({
        code: "INVALID_MESSAGE_ID",
      });
      await expect(messages.markRead("conv", [id], "u2", at)).rejects.toMatchObject({
        code: "INVALID_MESSAGE_ID",
      });
      expect(transaction).not.toHaveBeenCalled();
      expect(getAll).not.toHaveBeenCalled();
    },
  );

  it("returns empty batches without I/O", async () => {
    const getAll = vi.spyOn(db, "getAll");
    const transaction = vi.spyOn(db, "runTransaction");
    expect(await messages.findByIds("conv", [])).toEqual([]);
    expect(await messages.markRead("conv", [], "u1", at)).toEqual({ messages: [], changedIds: [] });
    expect(await messages.markDelivered("conv", [], "u1", at)).toEqual({
      messages: [],
      changedIds: [],
    });
    expect(getAll).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it("sanitizes provider failures for reads and writes", async () => {
    vi.spyOn(db, "getAll").mockRejectedValue(new Error("secret-provider-details"));
    vi.spyOn(db, "runTransaction").mockRejectedValue(new Error("secret-provider-details"));
    await expect(messages.findById("conv", "m1")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(messages.create(message)).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(messages.markDelivered("conv", ["m1"], "u2", at)).rejects.not.toThrow(
      "secret-provider-details",
    );
  });

  it("rejects invalid query and receipt parameters before I/O", async () => {
    const collection = vi.spyOn(db, "collection");
    const transaction = vi.spyOn(db, "runTransaction");

    for (const limit of [0, -1, 101, 1.5, Number.NaN]) {
      await expect(
        messages.listByConversation({ conversationId: "conv", limit }),
      ).rejects.toMatchObject({ code: "INVALID_MESSAGE_QUERY" });
    }

    await expect(
      messages.listByConversation({
        conversationId: "conv",
        limit: 1,
        cursor: { sentAt: "bad", messageId: "m1" },
      }),
    ).rejects.toMatchObject({ code: "INVALID_MESSAGE_QUERY" });
    await expect(messages.markRead("conv", ["m1"], "u2", "bad")).rejects.toMatchObject({
      code: "INVALID_MESSAGE_RECEIPT",
    });
    await expect(
      messages.markRead(
        "conv",
        Array.from({ length: 101 }, (_, i) => `m${i}`),
        "u2",
        at,
      ),
    ).rejects.toMatchObject({ code: "INVALID_MESSAGE_RECEIPT" });
    expect(collection).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});
