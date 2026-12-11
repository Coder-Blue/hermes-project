import { randomUUID } from "node:crypto";
import { type App, deleteApp, initializeApp } from "firebase-admin/app";
import { type Database, getDatabaseWithUrl } from "firebase-admin/database";
import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createRealtimeQueueRepository } from "../../src/repositories/firebase/queue-repository.js";
import { createFirestoreProfileRepository } from "../../src/repositories/firebase/profile-repository.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import { runQueueRepositoryContractTests } from "../repositories/queue-repository.contract.js";
import { authHeaders } from "../support/helpers.js";

const projectId = "demo-hermes";
const namespace = `${projectId}-f4-tests`;
const emulatorDatabaseUrl = `http://127.0.0.1:9000?ns=${namespace}`;

let appA: App | undefined;
let appB: App | undefined;
let dbA: Database;
let dbB: Database;
let firestore: Firestore | undefined;

function fixedClock(iso: string) {
  return () => new Date(iso);
}

function createIsolatedClient() {
  const app = initializeApp({ projectId, databaseURL: emulatorDatabaseUrl }, `f4-${randomUUID()}`);

  return {
    app,
    db: getDatabaseWithUrl(emulatorDatabaseUrl, app),
  };
}

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe(projectId);
  expect(process.env.FIREBASE_DATABASE_EMULATOR_HOST).toBe("127.0.0.1:9000");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");

  const first = createIsolatedClient();
  const second = createIsolatedClient();
  appA = first.app;
  dbA = first.db;
  appB = second.app;
  dbB = second.db;

  firestore = new Firestore({
    projectId,
    databaseId: "f4-spark-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  dbA.goOnline();
  dbB.goOnline();
  await dbA.ref().remove();

  const resetFirestore = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f4-spark-tests/documents",
    { method: "DELETE" },
  );

  expect(resetFirestore.status).toBe(200);
});

afterAll(async () => {
  if (firestore !== undefined) {
    await firestore.terminate();
  }

  if (appA !== undefined) {
    await deleteApp(appA);
  }

  if (appB !== undefined) {
    await deleteApp(appB);
  }
});

runQueueRepositoryContractTests("Realtime Database emulator", () =>
  createRealtimeQueueRepository(dbA, {
    clock: () => new Date("2026-01-01T00:00:30.000Z"),
  }),
);

describe("F4 Realtime Database concurrency, disconnect, and TTL", () => {
  it("resolves a two-client atomic claim race with exactly one winner and no leftover entry", async () => {
    const clock = fixedClock("2026-06-01T00:00:10.000Z");
    const repoA = createRealtimeQueueRepository(dbA, { clock });
    const repoB = createRealtimeQueueRepository(dbB, { clock });

    await repoA.enqueue({
      userId: "race-candidate",
      joinedAt: "2026-06-01T00:00:00.000Z",
      dateMode: false,
    });

    const outcomes = await Promise.all([
      repoA.claim("race-candidate"),
      repoB.claim("race-candidate"),
    ]);

    expect(outcomes.filter((won) => won)).toHaveLength(1);
    expect(outcomes.filter((won) => !won)).toHaveLength(1);
    await expect(repoA.listWaiting()).resolves.toEqual([]);
    await expect(repoB.listWaiting()).resolves.toEqual([]);

    const rawQueueSnapshot = await dbA.ref("queue/race-candidate").get();
    expect(rawQueueSnapshot.exists()).toBe(false);
  });

  it("clears presence automatically via onDisconnect when a client connection drops", async () => {
    const dropClient = createIsolatedClient();

    try {
      const clock = fixedClock("2026-06-01T00:00:00.000Z");
      const droppingRepo = createRealtimeQueueRepository(dropClient.db, { clock });
      const observerRepo = createRealtimeQueueRepository(dbB, { clock });

      await droppingRepo.setPresence({
        userId: "vanished-user",
        online: true,
        updatedAt: "2026-06-01T00:00:00.000Z",
        expiresAt: "2026-06-01T00:01:00.000Z",
      });

      await expect(observerRepo.getPresence("vanished-user")).resolves.toEqual({
        userId: "vanished-user",
        online: true,
        updatedAt: "2026-06-01T00:00:00.000Z",
        expiresAt: "2026-06-01T00:01:00.000Z",
      });

      dropClient.db.goOffline();

      await vi.waitFor(
        async () => {
          await expect(observerRepo.getPresence("vanished-user")).resolves.toBeNull();
        },
        { timeout: 3000, interval: 25 },
      );

      const rawPresence = await dbB.ref("presence/vanished-user").get();
      expect(rawPresence.exists()).toBe(false);
    } finally {
      await deleteApp(dropClient.app);
    }
  });

  it("expires stale queue and presence entries on read and leaves no durable history", async () => {
    let nowIso = "2026-06-01T00:00:00.000Z";
    const clock = () => new Date(nowIso);
    const writer = createRealtimeQueueRepository(dbA, { clock, queueEntryTtlMs: 30_000 });
    const reader = createRealtimeQueueRepository(dbB, { clock, queueEntryTtlMs: 30_000 });

    await writer.enqueue({
      userId: "stale-queued",
      joinedAt: "2026-06-01T00:00:00.000Z",
      dateMode: true,
    });

    await writer.setPresence({
      userId: "stale-queued",
      online: true,
      updatedAt: "2026-06-01T00:00:00.000Z",
      expiresAt: "2026-06-01T00:00:30.000Z",
    });

    const activeQueueRaw = await dbA.ref("queue/stale-queued").get();
    expect(activeQueueRaw.val()).toEqual({
      joined_at: "2026-06-01T00:00:00.000Z",
      date_mode: true,
      expires_at: "2026-06-01T00:00:30.000Z",
    });

    nowIso = "2026-06-01T00:00:31.000Z";

    await expect(reader.listWaiting()).resolves.toEqual([]);
    await expect(reader.getPresence("stale-queued")).resolves.toBeNull();

    const rootAfterExpiry = await dbA.ref().get();
    expect(rootAfterExpiry.exists()).toBe(false);
  });

  it("rejects corrupt stored records without leaking raw database payloads", async () => {
    await dbA.ref("queue/corrupt-user").set({ joined_at: "secret-corrupt-payload" });
    await dbA.ref("presence/corrupt-user").set({ online: "secret-corrupt-presence" });

    const repo = createRealtimeQueueRepository(dbB, {
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
    });

    await expect(repo.listWaiting()).rejects.toMatchObject({
      status: 503,
      code: "INVALID_STORED_DATA",
    });
    await expect(repo.claim("corrupt-user")).rejects.toMatchObject({
      status: 503,
      code: "INVALID_STORED_DATA",
    });
    await expect(repo.getPresence("corrupt-user")).rejects.toMatchObject({
      status: 503,
      code: "INVALID_STORED_DATA",
    });
    await expect(repo.claim("corrupt-user")).rejects.not.toThrow("secret-corrupt-payload");
  });

  it("matches two M3 users across separate app clients without leaving queue history", async () => {
    if (firestore === undefined) {
      throw new Error("Firestore emulator client not initialized");
    }

    const fs = firestore;
    const nowIso = "2026-06-01T00:00:00.000Z";
    const clock = () => new Date(nowIso);

    const makeServer = (rtdb: Database) =>
      createApp({
        envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true" },
        userRepository: createFirestoreUserRepository(fs),
        profileRepository: createFirestoreProfileRepository(fs),
        queueRepository: createRealtimeQueueRepository(rtdb, { clock }),
        clock,
      });

    const serverA = makeServer(dbA);
    const serverB = makeServer(dbB);

    for (const [server, token, name] of [
      [serverA, "dev-alice", "Minh Anh"],
      [serverB, "dev-bob", "Hoàng Nam"],
    ] as const) {
      const headers = { ...authHeaders(token), "Content-Type": "application/json" };
      expect((await server.request("/api/v1/auth/session", { headers })).status).toBe(200);

      const verified = await server.request("/api/v1/auth/verify-age", {
        method: "POST",
        headers,
        body: JSON.stringify({ birthDate: "2000-01-01", displayName: name }),
      });

      expect(verified.status).toBe(200);
    }

    const aliceJoin = await serverA.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-alice"), "Content-Type": "application/json" },
      body: JSON.stringify({ dateMode: false }),
    });

    expect(aliceJoin.status).toBe(200);
    expect(await aliceJoin.json()).toMatchObject({ status: "queued" });

    const bobJoin = await serverB.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-bob"), "Content-Type": "application/json" },
      body: JSON.stringify({ dateMode: false }),
    });

    expect(bobJoin.status).toBe(200);
    expect(await bobJoin.json()).toMatchObject({
      status: "matched",
      session: { userA: "alice", userB: "bob", state: "matched" },
    });

    const queueSnapshot = await dbA.ref("queue").get();
    expect(queueSnapshot.exists()).toBe(false);
  });
});
