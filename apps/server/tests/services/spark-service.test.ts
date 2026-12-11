import { describe, expect, it, vi } from "vitest";
import { createDefaultProfile } from "../../src/domain/profile.js";
import type { UserRecord } from "../../src/domain/user.js";
import { createInMemoryProfileRepository } from "../../src/repositories/profile-repository.js";
import { createInMemoryQueueRepository } from "../../src/repositories/queue-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { createSparkService } from "../../src/services/spark-service.js";

function verifiedUser(id: string, birthDate = "2000-01-01"): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: id,
    birthDate,
    isSuspended: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function principal(uid: string) {
  return {
    uid,
    email: `${uid}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
  };
}

describe("SparkService", () => {
  it("loads candidate users and profiles in batches rather than per row", async () => {
    const users = createInMemoryUserRepository([
      verifiedUser("u1", "2000-01-01"),
      verifiedUser("u2", "2001-01-01"),
      verifiedUser("u3", "1985-01-01"),
    ]);

    const profiles = createInMemoryProfileRepository([
      {
        ...createDefaultProfile("u1", "2026-01-01T00:00:00.000Z"),
        dateMode: {
          enabled: true,
          matchableFields: ["ageRange"],
          preferences: {
            ageRange: { min: 20, max: 28 },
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

    const findByIdsSpy = vi.spyOn(users, "findByIds");
    const findByUserIdsSpy = vi.spyOn(profiles, "findByUserIds");

    let tick = 0;

    const service = createSparkService({
      users,
      profiles,
      queue,
      clock: () => new Date(Date.parse("2026-06-01T00:00:00.000Z") + tick++ * 1000),
      idGenerator: () => "spark-batch-1",
    });

    await service.joinQueue(principal("u3"), { dateMode: true });
    await service.joinQueue(principal("u2"), { dateMode: true });

    findByIdsSpy.mockClear();
    findByUserIdsSpy.mockClear();

    const matched = await service.joinQueue(principal("u1"), { dateMode: true });

    expect(matched).toEqual({
      ok: true,
      outcome: {
        status: "matched",
        session: {
          id: "spark-batch-1",
          userA: "u2",
          userB: "u1",
          dateMode: true,
          state: "matched",
          createdAt: "2026-06-01T00:00:02.000Z",
          endedAt: null,
        },
      },
    });
    expect(findByIdsSpy).toHaveBeenCalledTimes(1);
    expect(findByUserIdsSpy).toHaveBeenCalledTimes(1);
    await expect(queue.listWaiting()).resolves.toEqual([
      { userId: "u3", joinedAt: "2026-06-01T00:00:00.000Z", dateMode: true },
    ]);
  });

  it("resolves concurrent joins without double-matching or leaving orphaned entries", async () => {
    const users = createInMemoryUserRepository([
      verifiedUser("u1"),
      verifiedUser("u2"),
      verifiedUser("u3"),
    ]);

    const profiles = createInMemoryProfileRepository();
    const queue = createInMemoryQueueRepository();

    let seq = 0;

    const service = createSparkService({
      users,
      profiles,
      queue,
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
      idGenerator: () => `spark-${++seq}`,
    });

    const results = await Promise.all([
      service.joinQueue(principal("u1"), {}),
      service.joinQueue(principal("u2"), {}),
      service.joinQueue(principal("u3"), {}),
    ]);

    const matchedSessionIds = new Set(
      results.flatMap((r) =>
        r.ok && r.outcome.status === "matched" ? [r.outcome.session.id] : [],
      ),
    );

    const queuedResults = results.filter((r) => r.ok && r.outcome.status === "queued");
    const waiting = await queue.listWaiting();

    expect(matchedSessionIds.size).toBe(1);
    expect(queuedResults).toHaveLength(1);
    expect(waiting).toHaveLength(1);
  });
});
