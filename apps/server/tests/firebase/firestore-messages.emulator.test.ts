import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { decodeMessageCursor } from "../../src/domain/conversation.js";
import { createFirestoreMessageRepository } from "../../src/repositories/firebase/message-repository.js";
import type { MessageRecord } from "../../src/types/domain.js";
import { runMessageRepositoryContractTests } from "../repositories/message-repository.contract.js";

let db: Firestore;
const conversationId = "conv_u1:u2";
const sentAt = "2026-06-01T10:00:00.000Z";

function message(id: string, overrides: Partial<MessageRecord> = {}): MessageRecord {
  return {
    id,
    conversationId,
    senderId: "u1",
    body: "Xin chao",
    sentAt,
    deliveredAt: null,
    readAt: null,
    ...overrides,
  };
}

function storedMessages(id = conversationId) {
  return db.collection("conversations").doc(id).collection("messages");
}

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f7-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const reset = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f7-tests/documents",
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);

  for (const partner of ["u2", "u3"]) {
    await db
      .collection("conversations")
      .doc(`conv_u1:${partner}`)
      .set({
        friendship_id: `u1:${partner}`,
        user_low: "u1",
        user_high: partner,
        created_at: "2026-06-01T00:00:00.000Z",
        last_message_at: null,
      });
  }
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

runMessageRepositoryContractTests("Firestore message repository emulator", () =>
  createFirestoreMessageRepository(db),
);

describe("F7 message transactions and pagination", () => {
  it("stores a message in its conversation subcollection and advances parent activity atomically", async () => {
    const repo = createFirestoreMessageRepository(db);
    await repo.create(message("m2"));
    await repo.create(message("m1", { sentAt: "2026-06-01T09:00:00.000Z" }));

    const saved = await storedMessages().doc("m2").get();
    expect(saved.data()).toEqual({
      conversation_id: conversationId,
      sender_id: "u1",
      body: "Xin chao",
      sent_at: sentAt,
      delivered_at: null,
      read_at: null,
    });
    expect((await db.collection("conversations").doc(conversationId).get()).data()).toMatchObject({
      last_message_at: sentAt,
    });

    await repo.create(message("m2", { body: "Replacement", sentAt: "2026-06-02T10:00:00.000Z" }));
    await expect(repo.findById(conversationId, "m2")).resolves.toEqual(message("m2"));
    expect((await db.collection("conversations").doc(conversationId).get()).data()).toMatchObject({
      last_message_at: sentAt,
    });
  });

  it("rolls back message creation for missing, corrupt, or non-member parent data", async () => {
    const repo = createFirestoreMessageRepository(db);
    await expect(repo.create(message("missing", { conversationId: "missing" }))).rejects.toThrow();
    expect((await storedMessages("missing").doc("missing").get()).exists).toBe(false);

    await db.collection("conversations").doc(conversationId).set({ last_message_at: null });
    await expect(repo.create(message("corrupt"))).rejects.toThrow();
    expect((await storedMessages().doc("corrupt").get()).exists).toBe(false);

    await expect(
      repo.create(message("outsider", { conversationId: "conv_u1:u3", senderId: "u2" })),
    ).rejects.toThrow();
    expect((await storedMessages("conv_u1:u3").doc("outsider").get()).exists).toBe(false);
  });

  it("uses value cursors after deleting the boundary and inserting newer messages", async () => {
    const repo = createFirestoreMessageRepository(db);

    for (const id of ["m1", "m2", "m3", "m4", "m5"]) {
      await repo.create(message(id));
    }

    const first = await repo.listByConversation({ conversationId, limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(["m5", "m4"]);
    const cursor = decodeMessageCursor(first.nextCursor ?? "");
    expect(cursor).toEqual({ sentAt, messageId: "m4" });
    await storedMessages().doc("m4").delete();
    await repo.create(message("m6"));

    const second = await repo.listByConversation({
      conversationId,
      limit: 2,
      cursor: cursor ?? undefined,
    });

    expect(second.items.map((item) => item.id)).toEqual(["m3", "m2"]);
    const next = decodeMessageCursor(second.nextCursor ?? "");
    expect(next).toEqual({ sentAt, messageId: "m2" });

    const last = await repo.listByConversation({
      conversationId,
      limit: 2,
      cursor: next ?? undefined,
    });

    expect(last.items.map((item) => item.id)).toEqual(["m1"]);
    expect(last.nextCursor).toBeNull();
  });

  it("deduplicates batched lookups in requested order and isolates identical message ids", async () => {
    const repo = createFirestoreMessageRepository(db);
    await repo.create(message("m1"));
    await repo.create(message("m2"));
    await repo.create(
      message("m1", { conversationId: "conv_u1:u3", senderId: "u3", body: "Other" }),
    );

    const found = await repo.findByIds(conversationId, ["m2", "missing", "m1", "m2"]);
    expect(found.map((item) => item.id)).toEqual(["m2", "m1"]);
    expect(found.every((item) => item.body === "Xin chao")).toBe(true);
    await expect(repo.findByIds(conversationId, [])).resolves.toEqual([]);
    await expect(repo.listByConversation({ conversationId: "missing", limit: 2 })).resolves.toEqual(
      { items: [], nextCursor: null },
    );
  });

  it("serializes duplicate creates and receipt races without losing delivery or read state", async () => {
    const repo = createFirestoreMessageRepository(db);
    await Promise.all([repo.create(message("m1")), repo.create(message("m1"))]);
    expect((await storedMessages().get()).size).toBe(1);

    const firstReceipt = "2026-06-01T10:01:00.000Z";
    const secondReceipt = "2026-06-01T10:02:00.000Z";

    const delivery = await Promise.all([
      repo.markDelivered(conversationId, ["m1", "m1"], "u2", firstReceipt),
      repo.markDelivered(conversationId, ["m1"], "u2", secondReceipt),
    ]);

    expect(delivery.flatMap((result) => result.changedIds)).toEqual(["m1"]);
    const beforeRead = await repo.findById(conversationId, "m1");
    expect([firstReceipt, secondReceipt]).toContain(beforeRead?.deliveredAt);

    const reads = await Promise.all([
      repo.markRead(conversationId, ["m1"], "u2", firstReceipt),
      repo.markRead(conversationId, ["m1"], "u2", secondReceipt),
    ]);

    expect(reads.flatMap((result) => result.changedIds)).toEqual(["m1"]);
    const afterRead = await repo.findById(conversationId, "m1");
    expect(afterRead?.deliveredAt).toBe(beforeRead?.deliveredAt);
    expect([firstReceipt, secondReceipt]).toContain(afterRead?.readAt);
  });

  it("refuses receipt changes by senders or users outside the parent conversation", async () => {
    const repo = createFirestoreMessageRepository(db);
    await repo.create(message("m1"));

    for (const recipient of ["u1", "u3"]) {
      await expect(repo.markDelivered(conversationId, ["m1"], recipient, sentAt)).resolves.toEqual({
        messages: [],
        changedIds: [],
      });
      await expect(repo.markRead(conversationId, ["m1"], recipient, sentAt)).resolves.toEqual({
        messages: [],
        changedIds: [],
      });
    }

    await expect(repo.findById(conversationId, "m1")).resolves.toEqual(message("m1"));
    const read = await repo.markRead(conversationId, ["m1"], "u2", "2026-06-01T10:03:00.000Z");
    expect(read.messages).toMatchObject([
      { deliveredAt: "2026-06-01T10:03:00.000Z", readAt: "2026-06-01T10:03:00.000Z" },
    ]);
  });

  it("rejects corrupt message records without exposing their contents", async () => {
    await storedMessages()
      .doc("corrupt")
      .set({ sender_id: "u1", body: "private-broken-body", sent_at: "invalid" });
    const repo = createFirestoreMessageRepository(db);
    await expect(repo.findById(conversationId, "corrupt")).rejects.toMatchObject({
      code: "INVALID_STORED_DATA",
      status: 503,
    });
    await expect(repo.findById(conversationId, "corrupt")).rejects.not.toThrow(
      "private-broken-body",
    );
  });
});
