import { FieldPath } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import { decodeMessageCursor } from "../../src/domain/conversation.js";
import {
  createFirestoreMessageRepository,
  type MessageFirestoreClient,
  type MessageFirestoreQueryLike,
} from "../../src/repositories/firebase/message-repository.js";
import { encodeConversation } from "../../src/repositories/firebase/social-documents.js";
import type { FirestoreMessageDocument } from "../../src/schemas/firestore-chat.schema.js";
import type { FirestoreConversationDocument } from "../../src/schemas/firestore-social.schema.js";
import type { MessageRecord } from "../../src/types/domain.js";

const at = "2026-06-01T10:00:00.000Z";
const later = "2026-06-01T10:01:00.000Z";
const conversationId = "conv_u1:u2";
const parentPath = `conversations/${conversationId}`;
const messagePath = (id: string) => `${parentPath}/messages/${id}`;

type Ref = { id: string; path: string };

const ref = (path: string): Ref => ({ path, id: path.split("/").at(-1) ?? "" });

function message(id = "m1", senderId = "u1", sentAt = at): MessageRecord {
  return { id, conversationId, senderId, body: "hello", sentAt, deliveredAt: null, readAt: null };
}

function fixture() {
  type Stored = FirestoreMessageDocument | FirestoreConversationDocument;

  const docs = new Map<string, Stored>();
  let pagePaths: string[] = [];

  const snapshot = (reference: Ref) => ({
    id: reference.id,
    exists: docs.has(reference.path),
    data: () => docs.get(reference.path),
  });

  const query: MessageFirestoreQueryLike = {
    where: vi.fn(() => query),
    orderBy: vi.fn(() => query),
    startAfter: vi.fn(() => query),
    limit: vi.fn(() => query),
    get: vi.fn(async () => ({
      docs: pagePaths.map((path) => snapshot(ref(path))),
      size: pagePaths.length,
    })),
  };

  const client: MessageFirestoreClient<Ref> = {
    doc: ref,
    collection: vi.fn(() => query),
    async getAll(...refs) {
      return refs.toReversed().map(snapshot);
    },
    async runTransaction(operation) {
      const writes: Array<() => void> = [];

      const read = (reference: Ref) => {
        if (writes.length !== 0) {
          throw new Error("Reads must precede writes");
        }

        return snapshot(reference);
      };

      const result = await operation({
        async get(reference) {
          return read(reference);
        },
        async getAll(...refs) {
          return refs.map(read);
        },
        create(reference, data) {
          if (docs.has(reference.path)) {
            throw new Error("Document already exists");
          }

          writes.push(() => {
            docs.set(reference.path, data);
          });
        },
        set(reference, data) {
          writes.push(() => {
            docs.set(reference.path, data);
          });
        },
        update(reference, data) {
          const existing = docs.get(reference.path);

          if (existing === undefined || !("friendship_id" in existing)) {
            throw new Error("Parent is missing");
          }

          writes.push(() => {
            docs.set(reference.path, { ...existing, ...data });
          });
        },
      });

      for (const write of writes) {
        write();
      }

      return result;
    },
  };

  function seedParent() {
    docs.set(
      parentPath,
      encodeConversation({
        id: conversationId,
        friendshipId: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: at,
        lastMessageAt: null,
      }),
    );
  }

  return {
    client,
    docs,
    query,
    seedParent,
    setPage(...ids: string[]) {
      pagePaths = ids.map(messagePath);
    },
    repo: createFirestoreMessageRepository(client),
  };
}

describe("Firestore message repository requests and transactions", () => {
  it("keeps repository methods callable when passed independently", async () => {
    const f = fixture();
    f.seedParent();
    await f.repo.create(message());
    const { findById } = f.repo;
    expect(await findById(conversationId, "m1")).toEqual(message());
  });
  it("commits the message with monotonic parent activity, preserving the first duplicate", async () => {
    const f = fixture();
    f.seedParent();
    await f.repo.create(message());
    expect(f.docs.get(parentPath)).toMatchObject({ last_message_at: at });
    await f.repo.create({ ...message(), body: "replacement", sentAt: later });
    expect(f.docs.get(parentPath)).toMatchObject({ last_message_at: at });
    expect(await f.repo.findById(conversationId, "m1")).toEqual(message());
    await f.repo.create(message("m2", "u2", later));
    await f.repo.create(message("older"));
    expect(f.docs.get(parentPath)).toMatchObject({ last_message_at: later });
    expect(await f.repo.findByIds(conversationId, ["m1", "missing", "m2", "m1"])).toEqual([
      message(),
      message("m2", "u2", later),
    ]);
  });

  it("refuses missing parents and nonmember senders without writes", async () => {
    const f = fixture();
    await expect(f.repo.create(message())).rejects.toMatchObject({
      code: "CONVERSATION_NOT_FOUND",
    });
    expect(f.docs.size).toBe(0);
    f.seedParent();
    await expect(f.repo.create(message("m1", "outsider"))).rejects.toMatchObject({
      code: "NOT_CONVERSATION_MEMBER",
    });
    expect(f.docs.size).toBe(1);
    expect(await f.repo.findById(conversationId, "absent")).toBeNull();
  });

  it("preserves first receipts, filters own and unknown messages, and makes repeated reads idempotent", async () => {
    const f = fixture();
    f.seedParent();
    await f.repo.create(message());
    await f.repo.create(message("own", "u2"));

    const first = await f.repo.markDelivered(
      conversationId,
      ["m1", "own", "missing", "m1"],
      "u2",
      at,
    );

    expect(first.changedIds).toEqual(["m1"]);
    expect(first.messages).toHaveLength(1);
    expect((await f.repo.markDelivered(conversationId, ["m1"], "u2", later)).changedIds).toEqual(
      [],
    );
    expect((await f.repo.markRead(conversationId, ["m1", "own"], "u2", later)).changedIds).toEqual([
      "m1",
    ]);
    expect((await f.repo.markRead(conversationId, ["m1"], "u2", later)).changedIds).toEqual([]);
    expect(await f.repo.findById(conversationId, "m1")).toMatchObject({
      deliveredAt: at,
      readAt: later,
    });
  });

  it("read implies delivery and outsiders or absent conversations cannot acknowledge messages", async () => {
    const f = fixture();
    expect(await f.repo.markRead(conversationId, ["m1"], "u2", at)).toEqual({
      messages: [],
      changedIds: [],
    });
    f.seedParent();
    await f.repo.create(message());
    expect(await f.repo.markRead(conversationId, ["m1"], "outsider", at)).toEqual({
      messages: [],
      changedIds: [],
    });
    expect((await f.repo.markRead(conversationId, ["m1"], "u2", at)).messages).toMatchObject([
      { deliveredAt: at, readAt: at },
    ]);
  });

  it("uses scoped composite ordering, both cursor values and a lookahead row", async () => {
    const f = fixture();
    f.seedParent();

    for (const id of ["m1", "m2", "m3"]) {
      await f.repo.create(message(id));
    }

    f.setPage("m3", "m2", "m1");
    const page = await f.repo.listByConversation({ conversationId, limit: 2 });
    expect(page.items.map((item) => item.id)).toEqual(["m3", "m2"]);
    expect(decodeMessageCursor(page.nextCursor ?? "")).toEqual({ sentAt: at, messageId: "m2" });
    expect(f.client.collection).toHaveBeenCalledWith(`${parentPath}/messages`);
    expect(f.query.where).toHaveBeenCalledWith("conversation_id", "==", conversationId);
    expect(f.query.orderBy).toHaveBeenCalledWith("sent_at", "desc");
    expect(f.query.orderBy).toHaveBeenCalledWith(FieldPath.documentId(), "desc");
    expect(f.query.limit).toHaveBeenCalledWith(3);
    f.setPage("m1");
    expect(
      (
        await f.repo.listByConversation({
          conversationId,
          limit: 2,
          cursor: { sentAt: at, messageId: "m2" },
        })
      ).nextCursor,
    ).toBeNull();
    expect(f.query.startAfter).toHaveBeenCalledWith(at, "m2");
    f.setPage();
    expect(await f.repo.listByConversation({ conversationId, limit: 2 })).toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it("accepts any cursor value the shared message contract allows", async () => {
    const f = fixture();
    f.seedParent();
    f.setPage();

    const page = await f.repo.listByConversation({
      conversationId,
      limit: 2,
      cursor: { sentAt: at, messageId: "boundary/older" },
    });

    expect(page).toEqual({ items: [], nextCursor: null });
    expect(f.query.startAfter).toHaveBeenCalledWith(at, "boundary/older");
  });
});
