import { describe, expect, it } from "vitest";
import { createDefaultProfile } from "../../src/domain/profile.js";
import type { UserRecord } from "../../src/domain/user.js";
import { createInMemoryProfileRepository } from "../../src/repositories/profile-repository.js";
import { createInMemoryQueueRepository } from "../../src/repositories/queue-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

function makeUser(
  id: string,
  options: { birthDate?: string | null; isSuspended?: boolean } = {},
): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: id,
    birthDate: options.birthDate === undefined ? "2000-01-01" : options.birthDate,
    isSuspended: options.isSuspended ?? false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("spark routes", () => {
  it("rejects unauthenticated, suspended, and unverified users", async () => {
    const users = createInMemoryUserRepository([
      makeUser("suspended-u", { isSuspended: true }),
      makeUser("unverified-u", { birthDate: null }),
    ]);

    const app = createTestApp({ userRepository: users });

    const unauth = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    expect(unauth.status).toBe(401);

    const suspended = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-suspended-u"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(suspended.status).toBe(403);

    expect(await suspended.json()).toMatchObject({
      error: { code: "ACCOUNT_SUSPENDED" },
    });

    const unverified = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-unverified-u"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(unverified.status).toBe(403);

    expect(await unverified.json()).toMatchObject({
      error: { code: "AGE_VERIFICATION_REQUIRED" },
    });
  });

  it("rejects unknown fields on queue join and invalid session ids on skip", async () => {
    const users = createInMemoryUserRepository([makeUser("u1")]);
    const app = createTestApp({ userRepository: users });

    const badBody = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateMode: false, extraField: true }),
    });

    expect(badBody.status).toBe(400);

    expect(await badBody.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const missingSpark = await app.request("/api/v1/spark/sessions/non-existent/skip", {
      method: "POST",
      headers: authHeaders("dev-u1"),
    });

    expect(missingSpark.status).toBe(404);

    expect(await missingSpark.json()).toMatchObject({
      error: { code: "SPARK_NOT_FOUND" },
    });
  });

  it("matches two casual users once, prevents duplicate join and second Spark, and skips silently", async () => {
    const users = createInMemoryUserRepository([makeUser("u1"), makeUser("u2")]);
    const queue = createInMemoryQueueRepository();

    const app = createTestApp({
      userRepository: users,
      queueRepository: queue,
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
      idGenerator: () => "spark-100",
    });

    const firstJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(firstJoin.status).toBe(200);

    expect(await firstJoin.json()).toEqual({
      status: "queued",
      entry: {
        userId: "u1",
        joinedAt: "2026-06-01T00:00:00.000Z",
        dateMode: false,
      },
    });

    const statusQueued = await app.request("/api/v1/spark/session", {
      headers: authHeaders("dev-u1"),
    });

    expect(statusQueued.status).toBe(200);

    expect(await statusQueued.json()).toEqual({
      activeSession: null,
      queueEntry: {
        userId: "u1",
        joinedAt: "2026-06-01T00:00:00.000Z",
        dateMode: false,
      },
      cooldownUntil: null,
    });

    const dupJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(dupJoin.status).toBe(409);

    expect(await dupJoin.json()).toMatchObject({
      error: { code: "ALREADY_IN_QUEUE" },
    });

    const secondJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u2"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(secondJoin.status).toBe(200);

    expect(await secondJoin.json()).toEqual({
      status: "matched",
      session: {
        id: "spark-100",
        userA: "u1",
        userB: "u2",
        dateMode: false,
        state: "matched",
        createdAt: "2026-06-01T00:00:00.000Z",
        endedAt: null,
      },
    });

    await expect(queue.listWaiting()).resolves.toEqual([]);

    const whileActive = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(whileActive.status).toBe(409);

    expect(await whileActive.json()).toMatchObject({
      error: { code: "SPARK_ALREADY_ACTIVE" },
    });

    const skipRes = await app.request("/api/v1/spark/sessions/spark-100/skip", {
      method: "POST",
      headers: authHeaders("dev-u1"),
    });

    expect(skipRes.status).toBe(200);

    expect(await skipRes.json()).toEqual({
      session: {
        id: "spark-100",
        userA: "u1",
        userB: "u2",
        dateMode: false,
        state: "ended",
        createdAt: "2026-06-01T00:00:00.000Z",
        endedAt: "2026-06-01T00:00:00.000Z",
      },
    });

    const idempotentSkip = await app.request("/api/v1/spark/sessions/spark-100/skip", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    expect(idempotentSkip.status).toBe(200);
  });

  it("keeps Date mode mismatches queued without falling back and excludes blocked pairs", async () => {
    const users = createInMemoryUserRepository([
      makeUser("u1", { birthDate: "2000-01-01" }),
      makeUser("u2", { birthDate: "1980-01-01" }),
      makeUser("u3", { birthDate: "2001-01-01" }),
      makeUser("u4", { birthDate: "2001-01-01" }),
    ]);

    const profiles = createInMemoryProfileRepository([
      {
        ...createDefaultProfile("u1", "2026-01-01T00:00:00.000Z"),
        dateMode: {
          enabled: true,
          matchableFields: ["ageRange"],
          preferences: {
            ageRange: { min: 20, max: 30 },
            genders: [],
            languages: [],
            interests: [],
            smoking: null,
          },
        },
      },
      {
        ...createDefaultProfile("u2", "2026-01-01T00:00:00.000Z"),
        dateMode: {
          enabled: true,
          matchableFields: [],
          preferences: {
            ageRange: null,
            genders: [],
            languages: [],
            interests: [],
            smoking: null,
          },
        },
      },
      {
        ...createDefaultProfile("u3", "2026-01-01T00:00:00.000Z"),
        dateMode: {
          enabled: true,
          matchableFields: [],
          preferences: {
            ageRange: null,
            genders: [],
            languages: [],
            interests: [],
            smoking: null,
          },
        },
      },
    ]);

    const queue = createInMemoryQueueRepository();

    const app = createTestApp({
      userRepository: users,
      profileRepository: profiles,
      queueRepository: queue,
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
      isBlocked: (a, b) => (a === "u1" && b === "u3") || (a === "u3" && b === "u1"),
    });

    const disabledDateJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u4"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateMode: true }),
    });

    expect(disabledDateJoin.status).toBe(400);

    expect(await disabledDateJoin.json()).toMatchObject({
      error: { code: "DATE_MODE_DISABLED" },
    });

    await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u2"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateMode: true }),
    });

    await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u3"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateMode: true }),
    });

    const res = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateMode: true }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "queued" });
  });

  it("enforces cooldown after repeated immediate leaves", async () => {
    const users = createInMemoryUserRepository([makeUser("u1")]);
    let nowMs = Date.parse("2026-06-01T00:00:00.000Z");

    const app = createTestApp({
      userRepository: users,
      clock: () => new Date(nowMs),
    });

    for (let i = 0; i < 3; i += 1) {
      await app.request("/api/v1/spark/queue", {
        method: "POST",
        headers: {
          ...authHeaders("dev-u1"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      nowMs += 2_000;

      const leaveRes = await app.request("/api/v1/spark/queue", {
        method: "DELETE",
        headers: authHeaders("dev-u1"),
      });

      expect(leaveRes.status).toBe(200);
      nowMs += 1_000;
    }

    const blockedJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(blockedJoin.status).toBe(429);

    expect(await blockedJoin.json()).toMatchObject({
      error: { code: "QUEUE_COOLDOWN_ACTIVE" },
    });
  });
});
