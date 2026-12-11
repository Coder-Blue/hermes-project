import { describe, expect, it, vi } from "vitest";
import {
  type RealtimeChildSnapshot,
  type RealtimeDatabaseClient,
  type RealtimeReferenceClient,
  createRealtimeQueueRepository,
} from "../../src/repositories/firebase/queue-repository.js";
import type { RealtimeStoredRecord } from "../../src/repositories/firebase/realtime-records.js";
import { runQueueRepositoryContractTests } from "../repositories/queue-repository.contract.js";

type FakeNodeStore = {
  nodes: Map<string, RealtimeStoredRecord>;
  disconnectArmed: Set<string>;
};

function createFakeRealtimeDatabase() {
  const store: FakeNodeStore = {
    nodes: new Map<string, RealtimeStoredRecord>(),
    disconnectArmed: new Set<string>(),
  };

  function makeReference(rawPath = ""): RealtimeReferenceClient {
    const normalizedPath = rawPath.replace(/^\/+|\/+$/g, "");

    return {
      async get() {
        if (normalizedPath === "queue" || normalizedPath === "presence") {
          const prefix = `${normalizedPath}/`;

          const children: RealtimeChildSnapshot[] = [...store.nodes.entries()].flatMap(
            ([fullPath, value]) => {
              if (!fullPath.startsWith(prefix)) {
                return [];
              }

              const key = fullPath.slice(prefix.length);

              if (key.length === 0 || key.includes("/")) {
                return [];
              }

              return [
                {
                  key,
                  exists: () => true,
                  val: () => ({ ...value }),
                },
              ];
            },
          );

          return {
            key: normalizedPath,
            exists: () => children.length > 0,
            val: () => (children.length === 0 ? null : {}),
            forEach(action) {
              for (const child of children) {
                if (action(child) === true) {
                  return true;
                }
              }

              return false;
            },
          };
        }

        const current = store.nodes.get(normalizedPath);
        const segments = normalizedPath.split("/");
        const key = segments[segments.length - 1] ?? null;

        return {
          key,
          exists: () => current !== undefined,
          val: () => (current === undefined ? null : { ...current }),
          forEach: () => false,
        };
      },

      async set(value) {
        store.nodes.set(normalizedPath, { ...value });
      },

      async remove() {
        store.nodes.delete(normalizedPath);
      },

      onDisconnect() {
        return {
          async remove() {
            store.disconnectArmed.add(normalizedPath);
          },
          async cancel() {
            store.disconnectArmed.delete(normalizedPath);
          },
        };
      },

      async transaction(transactionUpdate) {
        const existing = store.nodes.get(normalizedPath);
        const currentInput = existing === undefined ? null : { ...existing };
        const nextValue = transactionUpdate(currentInput);

        if (nextValue === undefined) {
          return { committed: false };
        }

        if (nextValue === null) {
          store.nodes.delete(normalizedPath);
        } else {
          store.nodes.set(normalizedPath, nextValue);
        }

        return { committed: true };
      },
    };
  }

  return {
    client: {
      ref(path?: string) {
        return makeReference(path);
      },
    },
    store,
    simulateDisconnect() {
      for (const path of store.disconnectArmed) {
        store.nodes.delete(path);
      }

      store.disconnectArmed.clear();
    },
  };
}

runQueueRepositoryContractTests("Realtime Database unit adapter", () => {
  const { client } = createFakeRealtimeDatabase();

  return createRealtimeQueueRepository(client, {
    clock: () => new Date("2026-01-01T00:00:30.000Z"),
  });
});

describe("Realtime Database queue repository boundaries", () => {
  it.each([
    "",
    ".",
    "..",
    "user/other",
    "user.dot",
    "user$1",
    "user#1",
    "user[0]",
    "user]0",
    "__reserved__",
    "x".repeat(129),
  ])("rejects unsafe Realtime Database path segment before I/O: %s", async (unsafeId) => {
    const { client } = createFakeRealtimeDatabase();
    const refSpy = vi.spyOn(client, "ref");

    const repo = createRealtimeQueueRepository(client, {
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
    });

    await expect(
      repo.enqueue({ userId: unsafeId, joinedAt: "2026-06-01T00:00:00.000Z", dateMode: false }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_USER_ID" });

    await expect(repo.dequeue(unsafeId)).rejects.toMatchObject({
      status: 400,
      code: "INVALID_USER_ID",
    });

    await expect(repo.claim(unsafeId)).rejects.toMatchObject({
      status: 400,
      code: "INVALID_USER_ID",
    });

    await expect(
      repo.setPresence({
        userId: unsafeId,
        online: true,
        updatedAt: "2026-06-01T00:00:00.000Z",
        expiresAt: "2026-06-01T00:01:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_USER_ID" });

    await expect(repo.getPresence(unsafeId)).rejects.toMatchObject({
      status: 400,
      code: "INVALID_USER_ID",
    });

    expect(refSpy).not.toHaveBeenCalled();
  });

  it("arms onDisconnect for online presence and clears or cancels it when offline", async () => {
    const { client, store, simulateDisconnect } = createFakeRealtimeDatabase();
    let nowIso = "2026-06-01T00:00:00.000Z";

    const repo = createRealtimeQueueRepository(client, {
      clock: () => new Date(nowIso),
    });

    await repo.setPresence({
      userId: "alice",
      online: true,
      updatedAt: "2026-06-01T00:00:00.000Z",
      expiresAt: "2026-06-01T00:01:00.000Z",
    });

    expect(store.disconnectArmed.has("presence/alice")).toBe(true);
    simulateDisconnect();
    await expect(repo.getPresence("alice")).resolves.toBeNull();

    await repo.setPresence({
      userId: "bob",
      online: true,
      updatedAt: "2026-06-01T00:00:00.000Z",
      expiresAt: "2026-06-01T00:01:00.000Z",
    });

    await repo.setPresence({
      userId: "bob",
      online: false,
      updatedAt: "2026-06-01T00:00:10.000Z",
      expiresAt: "2026-06-01T00:00:30.000Z",
    });

    expect(store.disconnectArmed.has("bob")).toBe(false);
    expect(store.disconnectArmed.has("presence/bob")).toBe(false);
    await expect(repo.getPresence("bob")).resolves.toMatchObject({ online: false });

    nowIso = "2026-06-01T00:00:30.000Z";
    await expect(repo.getPresence("bob")).resolves.toBeNull();
    expect(store.nodes.has("presence/bob")).toBe(false);

    await repo.setPresence({
      userId: "charlie",
      online: false,
      updatedAt: "2026-06-01T00:00:30.000Z",
      expiresAt: "2026-06-01T00:00:30.000Z",
    });

    expect(store.nodes.has("presence/charlie")).toBe(false);
  });

  it("expires stale queue and presence entries on read without leaving durable history", async () => {
    const { client, store } = createFakeRealtimeDatabase();
    let nowIso = "2026-06-01T00:00:00.000Z";

    const repo = createRealtimeQueueRepository(client, {
      clock: () => new Date(nowIso),
      queueEntryTtlMs: 30_000,
    });

    await repo.enqueue({
      userId: "stale-user",
      joinedAt: "2026-06-01T00:00:00.000Z",
      dateMode: false,
    });

    await repo.enqueue({
      userId: "fresh-user",
      joinedAt: "2026-06-01T00:00:20.000Z",
      dateMode: false,
    });

    await repo.setPresence({
      userId: "stale-user",
      online: true,
      updatedAt: "2026-06-01T00:00:00.000Z",
      expiresAt: "2026-06-01T00:00:30.000Z",
    });

    nowIso = "2026-06-01T00:00:31.000Z";

    await expect(repo.claim("stale-user")).resolves.toBe(false);
    expect(store.nodes.has("queue/stale-user")).toBe(false);

    await repo.enqueue({
      userId: "stale-on-list",
      joinedAt: "2026-06-01T00:00:00.000Z",
      dateMode: false,
    });

    await expect(repo.listWaiting()).resolves.toEqual([
      {
        userId: "fresh-user",
        joinedAt: "2026-06-01T00:00:20.000Z",
        dateMode: false,
      },
    ]);

    expect(store.nodes.has("queue/stale-on-list")).toBe(false);
    await expect(repo.getPresence("stale-user")).resolves.toBeNull();
    expect(store.nodes.has("presence/stale-user")).toBe(false);
  });

  it("sanitizes provider errors without leaking internal error details", async () => {
    const failingClient: RealtimeDatabaseClient = {
      ref() {
        throw new Error("rtdb-internal-token-or-url-secret");
      },
    };

    const repo = createRealtimeQueueRepository(failingClient, {
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
    });

    await expect(repo.listWaiting()).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });

    await expect(repo.listWaiting()).rejects.not.toThrow("rtdb-internal-token-or-url-secret");
    await expect(repo.claim("alice")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(repo.getPresence("alice")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
  });
});
