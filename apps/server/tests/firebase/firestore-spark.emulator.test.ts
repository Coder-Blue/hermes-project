import { randomUUID } from "node:crypto";
import { type App, deleteApp, initializeApp } from "firebase-admin/app";
import { type Database, getDatabaseWithUrl } from "firebase-admin/database";
import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createSparkSession } from "../../src/domain/matching.js";
import type { DomainEvent } from "../../src/domain/social.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createFirestoreDecisionRepository } from "../../src/repositories/firebase/decision-repository.js";
import { createFirestoreProfileRepository } from "../../src/repositories/firebase/profile-repository.js";
import { createRealtimeQueueRepository } from "../../src/repositories/firebase/queue-repository.js";
import { createFirestoreSparkRepository } from "../../src/repositories/firebase/spark-repository.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import { makeDecisionDocumentId } from "../../src/repositories/firebase/spark-documents.js";
import { runDecisionRepositoryContractTests } from "../repositories/decision-repository.contract.js";
import { runSparkRepositoryContractTests } from "../repositories/spark-repository.contract.js";
import { authHeaders } from "../support/helpers.js";

const projectId = "demo-hermes";
const databaseId = "f5-tests";
const rtdbUrl = "http://127.0.0.1:9000?ns=demo-hermes-f5-tests";

let db: Firestore;
let rtdbApp: App | undefined;
let rtdb: Database;

function fixedClock(iso: string) {
  return () => new Date(iso);
}

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe(projectId);
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  expect(process.env.FIREBASE_DATABASE_EMULATOR_HOST).toBe("127.0.0.1:9000");

  db = new Firestore({
    projectId,
    databaseId,
    host: "127.0.0.1:8080",
    ssl: false,
  });

  rtdbApp = initializeApp({ projectId, databaseURL: rtdbUrl }, `f5-${randomUUID()}`);
  rtdb = getDatabaseWithUrl(rtdbUrl, rtdbApp);
});

beforeEach(async () => {
  const reset = await fetch(
    `http://127.0.0.1:8080/emulator/v1/projects/${projectId}/databases/${databaseId}/documents`,
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);
  await rtdb.ref().remove();
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }

  if (rtdbApp !== undefined) {
    await deleteApp(rtdbApp);
  }
});

runSparkRepositoryContractTests("Firestore SparkRepository emulator", () =>
  createFirestoreSparkRepository(db),
);

runDecisionRepositoryContractTests("Firestore DecisionRepository emulator", () =>
  createFirestoreDecisionRepository(db),
);

describe("F5 Spark and decision transactions on Firestore emulator", () => {
  it("persists snake_case Spark documents with decision_deadline_at once ended", async () => {
    const sparks = createFirestoreSparkRepository(db, { decisionWindowSeconds: 900 });

    const created = createSparkSession({
      id: "spark-window-1",
      userA: "alice",
      userB: "bob",
      dateMode: true,
      createdAt: "2026-06-01T00:00:00.000Z",
    });

    await expect(sparks.create(created)).resolves.toEqual({ ok: true });

    const activeRaw = await db.doc("spark_sessions/spark-window-1").get();
    expect(activeRaw.data()).toEqual({
      user_a: "alice",
      user_b: "bob",
      date_mode: true,
      state: "matched",
      created_at: "2026-06-01T00:00:00.000Z",
      ended_at: null,
      ended_by: null,
      end_reason: null,
      decision_deadline_at: null,
    });

    await sparks.endActiveBetweenUsers(
      "alice",
      "bob",
      "alice",
      "completed",
      "2026-06-01T00:05:00.000Z",
    );

    const endedRaw = await db.doc("spark_sessions/spark-window-1").get();
    expect(endedRaw.data()).toMatchObject({
      state: "ended",
      ended_at: "2026-06-01T00:05:00.000Z",
      ended_by: "alice",
      end_reason: "completed",
      decision_deadline_at: "2026-06-01T00:20:00.000Z",
    });
  });

  it("enforces at most one active Spark per user under concurrent match creation", async () => {
    const sparks = createFirestoreSparkRepository(db);

    const outcomes = await Promise.all([
      sparks.create(
        createSparkSession({
          id: "spark-race-a",
          userA: "alice",
          userB: "shared-user",
          dateMode: false,
          createdAt: "2026-06-01T00:00:00.000Z",
        }),
      ),
      sparks.create(
        createSparkSession({
          id: "spark-race-b",
          userA: "shared-user",
          userB: "charlie",
          dateMode: false,
          createdAt: "2026-06-01T00:00:00.000Z",
        }),
      ),
    ]);

    expect(outcomes.filter((item) => item.ok)).toHaveLength(1);
    expect(outcomes.filter((item) => !item.ok)).toEqual([
      { ok: false, reason: "SPARK_ALREADY_ACTIVE" },
    ]);
  });

  it("stores one decision document per (spark, user) and rejects concurrent conflicting writes", async () => {
    const decisions = createFirestoreDecisionRepository(db);

    const outcomes = await Promise.all([
      decisions.saveOnce({
        sparkId: "spark-dup-race",
        userId: "alice",
        decision: "accept",
        decidedAt: "2026-06-01T00:05:00.000Z",
      }),
      decisions.saveOnce({
        sparkId: "spark-dup-race",
        userId: "alice",
        decision: "decline",
        decidedAt: "2026-06-01T00:05:01.000Z",
      }),
    ]);

    expect(outcomes.filter((item) => item.ok)).toHaveLength(1);
    expect(outcomes.filter((item) => !item.ok)).toHaveLength(1);

    const allStored = await db.collection("spark_decisions").get();
    expect(allStored.docs.map((doc) => doc.id)).toEqual([
      makeDecisionDocumentId("spark-dup-race", "alice"),
    ]);
  });

  it("handles two simultaneous accepts and duplicate decision retries across M4 HTTP routes", async () => {
    let nowMs = Date.parse("2026-06-01T00:00:00.000Z");
    const clock = () => new Date(nowMs);
    const friendships = createInMemoryFriendshipRepository();
    const conversations = createInMemoryConversationRepository();
    const events: DomainEvent[] = [];

    const createAppInstance = () =>
      createApp({
        envSource: {
          NODE_ENV: "test",
          ALLOW_DEV_AUTH: "true",
          DECISION_WINDOW_SECONDS: "900",
        },
        userRepository: createFirestoreUserRepository(db),
        profileRepository: createFirestoreProfileRepository(db),
        queueRepository: createRealtimeQueueRepository(rtdb, { clock }),
        sparkRepository: createFirestoreSparkRepository(db, { decisionWindowSeconds: 900 }),
        decisionRepository: createFirestoreDecisionRepository(db),
        friendshipRepository: friendships,
        conversationRepository: conversations,
        clock,
        idGenerator: () => "spark-mutual-1",
        onEvent: (event) => {
          events.push(event);
        },
      });

    const appA = createAppInstance();
    const appB = createAppInstance();

    for (const [instance, token, name] of [
      [appA, "dev-alice", "Minh Anh"],
      [appB, "dev-bob", "Hoàng Nam"],
    ] as const) {
      const headers = { ...authHeaders(token), "Content-Type": "application/json" };
      expect((await instance.request("/api/v1/auth/session", { headers })).status).toBe(200);

      const verified = await instance.request("/api/v1/auth/verify-age", {
        method: "POST",
        headers,
        body: JSON.stringify({ birthDate: "2000-01-01", displayName: name }),
      });

      expect(verified.status).toBe(200);
    }

    await appA.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-alice"), "Content-Type": "application/json" },
      body: JSON.stringify({ dateMode: false }),
    });

    const matchRes = await appB.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-bob"), "Content-Type": "application/json" },
      body: JSON.stringify({ dateMode: false }),
    });

    expect(matchRes.status).toBe(200);

    nowMs += 60_000;

    const endRes = await appA.request("/api/v1/spark/sessions/spark-mutual-1/end", {
      method: "POST",
      headers: authHeaders("dev-alice"),
    });

    expect(endRes.status).toBe(200);

    nowMs += 5_000;

    const [aliceAccept, bobAccept] = await Promise.all([
      appA.request("/api/v1/spark/sessions/spark-mutual-1/decision", {
        method: "POST",
        headers: {
          ...authHeaders("dev-alice"),
          "Content-Type": "application/json",
          "Idempotency-Key": "alice-accept-1",
        },
        body: JSON.stringify({ decision: "accept" }),
      }),
      appB.request("/api/v1/spark/sessions/spark-mutual-1/decision", {
        method: "POST",
        headers: {
          ...authHeaders("dev-bob"),
          "Content-Type": "application/json",
          "Idempotency-Key": "bob-accept-1",
        },
        body: JSON.stringify({ decision: "accept" }),
      }),
    ]);

    expect(aliceAccept.status).toBe(200);
    expect(bobAccept.status).toBe(200);
    const aliceBody = await aliceAccept.json();
    const bobBody = await bobAccept.json();

    expect(Object.keys(aliceBody)).toEqual(["decision"]);
    expect(Object.keys(bobBody)).toEqual(["decision"]);
    expect(aliceBody).toMatchObject({
      decision: { sparkId: "spark-mutual-1", decision: "accept" },
    });
    expect(bobBody).toMatchObject({
      decision: { sparkId: "spark-mutual-1", decision: "accept" },
    });
    expect(aliceBody.decision).not.toHaveProperty("partnerDecision");
    expect(bobBody.decision).not.toHaveProperty("partnerDecision");

    const aliceRetry = await appA.request("/api/v1/spark/sessions/spark-mutual-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-alice"),
        "Content-Type": "application/json",
        "Idempotency-Key": "alice-accept-1",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(aliceRetry.status).toBe(200);
    await expect(friendships.listByUserId("alice")).resolves.toHaveLength(1);
    await expect(conversations.listByUserId("alice")).resolves.toHaveLength(1);
    expect(events.filter((item) => item.type === "friendship.created")).toHaveLength(1);

    const conflictingDuplicate = await appA.request(
      "/api/v1/spark/sessions/spark-mutual-1/decision",
      {
        method: "POST",
        headers: {
          ...authHeaders("dev-alice"),
          "Content-Type": "application/json",
          "Idempotency-Key": "alice-decline-2",
        },
        body: JSON.stringify({ decision: "decline" }),
      },
    );

    expect(conflictingDuplicate.status).toBe(409);
    expect(await conflictingDuplicate.json()).toMatchObject({
      error: { code: "DECISION_ALREADY_SUBMITTED" },
    });

    const fixed = createRealtimeQueueRepository(rtdb, {
      clock: fixedClock("2026-06-01T00:05:00.000Z"),
    });

    await expect(fixed.listWaiting()).resolves.toEqual([]);
  });
});
