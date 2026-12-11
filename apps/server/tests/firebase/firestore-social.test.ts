import { describe, expect, it, vi } from "vitest";
import { createFirestoreBlockRepository } from "../../src/repositories/firebase/block-repository.js";
import { createFirestoreConversationRepository } from "../../src/repositories/firebase/conversation-repository.js";
import { createFirestoreFriendshipRepository } from "../../src/repositories/firebase/friendship-repository.js";
import { createFirestoreReportRepository } from "../../src/repositories/firebase/report-repository.js";
import {
  type FirestoreSocialWriteRecord,
  makeFriendshipDocumentId,
} from "../../src/repositories/firebase/social-documents.js";
import { createFirestoreSocialTransactions } from "../../src/repositories/firebase/social-transactions.js";
import { runSocialRepositoriesContractTests } from "../repositories/social-repositories.contract.js";

type FakeSnapshot = {
  id: string;
  exists: boolean;
  data: () => FirestoreSocialWriteRecord | undefined;
};

type FakeFilter = {
  collectionName: string;
  field: string;
  value: string;
};

function createFakeSocialFirestore() {
  const docs = new Map<string, FirestoreSocialWriteRecord>();
  let txQueue = Promise.resolve();

  function docRef(collectionName: string, id: string) {
    const path = `${collectionName}/${id}`;

    return {
      path,
      id,
      async get(): Promise<FakeSnapshot> {
        const value = docs.get(path);

        return {
          id,
          exists: value !== undefined,
          data: () => (value === undefined ? undefined : { ...value }),
        };
      },
    };
  }

  function queryRef(
    collectionName: string,
    field: string,
    value: string,
  ): FakeFilter & {
    get(): Promise<{ docs: readonly FakeSnapshot[] }>;
  } {
    return {
      collectionName,
      field,
      value,
      async get() {
        const prefix = `${collectionName}/`;
        const matches: FakeSnapshot[] = [];

        for (const [path, record] of docs.entries()) {
          if (!path.startsWith(prefix)) {
            continue;
          }

          const id = path.slice(prefix.length);
          const candidate: Record<string, string | null | undefined> = record;

          if (candidate[field] === value) {
            matches.push({ id, exists: true, data: () => ({ ...record }) });
          }
        }

        return { docs: matches };
      },
    };
  }

  type FakeDocRef = ReturnType<typeof docRef>;

  const client = {
    collection(name: string) {
      return {
        doc(id: string) {
          return docRef(name, id);
        },
        where(field: string, _op: "==", value: string) {
          return queryRef(name, field, value);
        },
      };
    },
    async getAll(...refs: readonly FakeDocRef[]): Promise<FakeSnapshot[]> {
      return Promise.all(refs.map((ref) => ref.get()));
    },
    async runTransaction<T>(
      callback: (transaction: {
        get: (ref: FakeDocRef) => Promise<FakeSnapshot>;
        set: (ref: FakeDocRef, data: FirestoreSocialWriteRecord) => void;
        delete: (ref: FakeDocRef) => void;
      }) => Promise<T>,
    ): Promise<T> {
      const execute = async (): Promise<T> => {
        const writes: Array<
          | { kind: "set"; path: string; data: FirestoreSocialWriteRecord }
          | { kind: "delete"; path: string }
        > = [];

        let wrote = false;

        const result = await callback({
          async get(ref) {
            if (wrote) {
              throw new Error("Firestore transactions require all reads before writes.");
            }

            return ref.get();
          },
          set(ref, data) {
            wrote = true;
            writes.push({ kind: "set", path: ref.path, data: { ...data } });
          },
          delete(ref) {
            wrote = true;
            writes.push({ kind: "delete", path: ref.path });
          },
        });

        for (const write of writes) {
          if (write.kind === "set") {
            docs.set(write.path, write.data);
          } else {
            docs.delete(write.path);
          }
        }

        return result;
      };

      const next = txQueue.then(execute, execute);

      txQueue = next.then(
        () => undefined,
        () => undefined,
      );

      return next;
    },
  };

  return { client, docs };
}

runSocialRepositoriesContractTests("Firestore social repositories unit adapter", () => {
  const { client } = createFakeSocialFirestore();

  return {
    friendships: createFirestoreFriendshipRepository(client),
    blocks: createFirestoreBlockRepository(client),
    conversations: createFirestoreConversationRepository(client),
    reports: createFirestoreReportRepository(client),
  };
});

describe("Firestore social transactions and boundaries", () => {
  it.each(["", ".", "..", "u/1", "__reserved__", "x".repeat(129)])(
    "rejects unsafe user, conversation, and report ids before Firestore I/O: %s",
    async (unsafeId) => {
      const { client } = createFakeSocialFirestore();
      const collectionSpy = vi.spyOn(client, "collection");
      const getAllSpy = vi.spyOn(client, "getAll");
      const txSpy = vi.spyOn(client, "runTransaction");

      const friendships = createFirestoreFriendshipRepository(client);
      const blocks = createFirestoreBlockRepository(client);
      const conversations = createFirestoreConversationRepository(client);
      const reports = createFirestoreReportRepository(client);
      const tx = createFirestoreSocialTransactions(client);

      await expect(friendships.findByUsers(unsafeId, "u2")).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(blocks.isBlocked(unsafeId, "u2")).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(conversations.findById(unsafeId)).rejects.toMatchObject({
        code: "INVALID_CONVERSATION_ID",
      });
      await expect(reports.findById(unsafeId)).rejects.toMatchObject({
        code: "INVALID_REPORT_ID",
      });
      await expect(
        tx.createFriendshipAndConversation({
          userA: unsafeId,
          userB: "u2",
          createdAt: "2026-06-01T00:00:00.000Z",
        }),
      ).rejects.toMatchObject({ code: "INVALID_USER_ID" });
      await expect(
        tx.blockAndRemoveFriendship({
          blockerId: unsafeId,
          blockedId: "u2",
          createdAt: "2026-06-01T00:00:00.000Z",
        }),
      ).rejects.toMatchObject({ code: "INVALID_USER_ID" });

      expect(collectionSpy).not.toHaveBeenCalled();
      expect(getAllSpy).not.toHaveBeenCalled();
      expect(txSpy).not.toHaveBeenCalled();
    },
  );

  it("creates friendship and conversation in one transaction, refuses blocked pairs, and rolls back on failure", async () => {
    const { client, docs } = createFakeSocialFirestore();
    const tx = createFirestoreSocialTransactions(client);
    const blocks = createFirestoreBlockRepository(client);

    const created = await tx.createFriendshipAndConversation({
      userA: "u2",
      userB: "u1",
      createdAt: "2026-06-01T00:00:00.000Z",
    });

    expect(created).toMatchObject({
      ok: true,
      createdFriendship: true,
      createdConversation: true,
      friendship: { id: "u1:u2", userLow: "u1", userHigh: "u2" },
      conversation: { id: "conv_u1:u2", friendshipId: "u1:u2" },
    });

    await blocks.block({
      blockerId: "u3",
      blockedId: "u1",
      createdAt: "2026-06-01T00:01:00.000Z",
    });

    await expect(
      tx.createFriendshipAndConversation({
        userA: "u1",
        userB: "u3",
        createdAt: "2026-06-01T00:02:00.000Z",
      }),
    ).resolves.toEqual({ ok: false, reason: "PAIR_BLOCKED" });

    expect(docs.has(`friendships/${makeFriendshipDocumentId("u1", "u3")}`)).toBe(false);
    expect(docs.has("conversations/conv_u1:u3")).toBe(false);

    docs.set("conversations/conv_u4:u5", {
      friendship_id: "corrupt",
      user_low: "u5",
      user_high: "u4",
      created_at: "bad-date",
      last_message_at: null,
    });

    await expect(
      tx.createFriendshipAndConversation({
        userA: "u4",
        userB: "u5",
        createdAt: "2026-06-01T00:03:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 503, code: "INVALID_STORED_DATA" });

    expect(docs.has(`friendships/${makeFriendshipDocumentId("u4", "u5")}`)).toBe(false);
  });

  it("blocks and removes friendship in one transaction and rolls back block on failure", async () => {
    const { client, docs } = createFakeSocialFirestore();
    const tx = createFirestoreSocialTransactions(client);
    const friendships = createFirestoreFriendshipRepository(client);

    await friendships.createIfAbsent({
      id: "u1:u2",
      userLow: "u1",
      userHigh: "u2",
      createdAt: "2026-06-01T00:00:00.000Z",
      removedAt: null,
    });

    const first = await tx.blockAndRemoveFriendship({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: "2026-06-01T00:05:00.000Z",
    });

    expect(first.createdBlock).toBe(true);
    expect(first.removedFriendship).toMatchObject({
      id: "u1:u2",
      removedAt: "2026-06-01T00:05:00.000Z",
    });

    const double = await tx.blockAndRemoveFriendship({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: "2026-06-01T00:06:00.000Z",
    });

    expect(double.createdBlock).toBe(false);
    expect(double.removedFriendship).toBeNull();

    docs.set(`friendships/${makeFriendshipDocumentId("u8", "u9")}`, {
      user_low: "u9",
      user_high: "u8",
      created_at: "bad-date",
      removed_at: null,
    });

    await expect(
      tx.blockAndRemoveFriendship({
        blockerId: "u8",
        blockedId: "u9",
        createdAt: "2026-06-01T00:07:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 503, code: "INVALID_STORED_DATA" });

    expect(docs.has("blocks/blk:u8:u9")).toBe(false);
  });

  it("sanitizes unexpected provider failures without leaking details", async () => {
    const { client } = createFakeSocialFirestore();
    vi.spyOn(client, "collection").mockImplementation(() => {
      throw new Error("firestore-secret-endpoint");
    });

    const friendships = createFirestoreFriendshipRepository(client);
    const blocks = createFirestoreBlockRepository(client);

    await expect(friendships.findByUsers("u1", "u2")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(blocks.isBlocked("u1", "u2")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(friendships.findByUsers("u1", "u2")).rejects.not.toThrow(
      "firestore-secret-endpoint",
    );
  });
});
