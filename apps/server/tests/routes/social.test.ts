import { describe, expect, it } from "vitest";
import type { DomainEvent } from "../../src/domain/social.js";
import type { UserRecord } from "../../src/domain/user.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemorySparkRepository } from "../../src/repositories/spark-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

function makeUser(id: string, isSuspended = false): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: id,
    birthDate: "2000-01-01",
    isSuspended,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("friendship, block, and reports", () => {
  it("supports unfriend, bidirectional block/unblock, room eviction, friend.removed event, and report authorization", async () => {
    const users = createInMemoryUserRepository([
      makeUser("u1"),
      makeUser("u2"),
      makeUser("u3"),
      makeUser("suspended-u", true),
    ]);

    const friendships = createInMemoryFriendshipRepository([
      {
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T00:00:00.000Z",
        removedAt: null,
      },
      {
        id: "u1:u3",
        userLow: "u1",
        userHigh: "u3",
        createdAt: "2026-06-01T00:00:00.000Z",
        removedAt: null,
      },
    ]);

    const sparks = createInMemorySparkRepository();
    const events: DomainEvent[] = [];
    const roomEvictions: [string, string][] = [];

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      sparkRepository: sparks,
      clock: () => new Date("2026-06-01T00:10:00.000Z"),
      idGenerator: () => "generated-1",
      evictFromRooms: (a, b) => {
        roomEvictions.push([a, b]);
      },
      onEvent: (event) => {
        events.push(event);
      },
    });

    // Suspended user cannot access social routes
    const suspendedFriends = await app.request("/api/v1/friends", {
      headers: authHeaders("dev-suspended-u"),
    });

    expect(suspendedFriends.status).toBe(403);

    // Unfriend u3 explicitly
    const selfUnfriend = await app.request("/api/v1/friends/u1", {
      method: "DELETE",
      headers: authHeaders("dev-u1"),
    });

    expect(selfUnfriend.status).toBe(400);

    const unfriendRes = await app.request("/api/v1/friends/u3", {
      method: "DELETE",
      headers: authHeaders("dev-u1"),
    });

    expect(unfriendRes.status).toBe(200);
    expect(await unfriendRes.json()).toEqual({ removed: true });

    const unfriendAgainRes = await app.request("/api/v1/friends/u3", {
      method: "DELETE",
      headers: authHeaders("dev-u1"),
    });

    expect(unfriendAgainRes.status).toBe(200);
    expect(await unfriendAgainRes.json()).toEqual({ removed: false });

    // Match u1 and u2 into active Spark
    await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-u2"), "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    // Block validation errors
    const selfBlock = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-self",
      },
      body: JSON.stringify({ userId: "u1" }),
    });

    expect(selfBlock.status).toBe(400);

    const missingTargetBlock = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-missing",
      },
      body: JSON.stringify({ userId: "no-such-user" }),
    });

    expect(missingTargetBlock.status).toBe(404);

    // Double block is idempotent
    const firstBlock = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-1",
      },
      body: JSON.stringify({ userId: "u2" }),
    });

    expect(firstBlock.status).toBe(200);

    const secondBlock = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-2",
      },
      body: JSON.stringify({ userId: "u2" }),
    });

    expect(secondBlock.status).toBe(200);
    await expect(friendships.findByUsers("u1", "u2")).resolves.toBeNull();
    await expect(sparks.findActiveByUserId("u1")).resolves.toBeNull();
    expect(roomEvictions).toEqual([
      ["u1", "u2"],
      ["u1", "u2"],
    ]);
    expect(events).toEqual([
      {
        type: "friend.removed",
        friendshipId: "u1:u3",
        userIds: ["u1", "u3"],
        removedBy: "u1",
        reason: "unfriended",
        occurredAt: "2026-06-01T00:10:00.000Z",
      },
      {
        type: "spark.ended",
        sparkId: "generated-1",
        endedBy: "u1",
        reason: "blocked",
        recipientIds: expect.arrayContaining(["u1", "u2"]),
        occurredAt: "2026-06-01T00:10:00.000Z",
      },
      {
        type: "friend.removed",
        friendshipId: "u1:u2",
        userIds: ["u1", "u2"],
        removedBy: "u1",
        reason: "blocked",
        occurredAt: "2026-06-01T00:10:00.000Z",
      },
    ]);

    // List and remove blocks
    const listBlocksRes = await app.request("/api/v1/friends/blocks", {
      headers: authHeaders("dev-u1"),
    });

    expect(listBlocksRes.status).toBe(200);
    expect(await listBlocksRes.json()).toEqual({
      blocks: [{ blockerId: "u1", blockedId: "u2", createdAt: "2026-06-01T00:10:00.000Z" }],
    });

    const selfUnblock = await app.request("/api/v1/friends/blocks/u1", {
      method: "DELETE",
      headers: authHeaders("dev-u1"),
    });

    expect(selfUnblock.status).toBe(400);

    const unblockRes = await app.request("/api/v1/friends/blocks/u2", {
      method: "DELETE",
      headers: authHeaders("dev-u1"),
    });

    expect(unblockRes.status).toBe(200);
    expect(await unblockRes.json()).toEqual({ unblocked: true });

    // Reports: rejects self-report, unknown target, missing spark, and unauthorized spark attachment
    const selfReport = await app.request("/api/v1/reports", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: "u1",
        category: "spam",
        description: "Self test",
      }),
    });

    expect(selfReport.status).toBe(400);
    expect(await selfReport.json()).toMatchObject({
      error: { code: "SELF_REPORT_NOT_ALLOWED" },
    });

    const unknownTarget = await app.request("/api/v1/reports", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: "ghost-user",
        category: "spam",
        description: "Missing target",
      }),
    });

    expect(unknownTarget.status).toBe(404);
    expect(await unknownTarget.json()).toMatchObject({
      error: { code: "REPORTED_USER_NOT_FOUND" },
    });

    const missingSpark = await app.request("/api/v1/reports", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: "u2",
        sparkId: "missing-spark",
        category: "harassment",
        description: "Missing spark id",
      }),
    });

    expect(missingSpark.status).toBe(404);
    expect(await missingSpark.json()).toMatchObject({
      error: { code: "SPARK_NOT_FOUND" },
    });

    const wrongSpark = await app.request("/api/v1/reports", {
      method: "POST",
      headers: { ...authHeaders("dev-u3"), "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: "u2",
        sparkId: "generated-1",
        category: "harassment",
        description: "Not my spark",
      }),
    });

    expect(wrongSpark.status).toBe(403);
    expect(await wrongSpark.json()).toMatchObject({
      error: { code: "REPORT_SPARK_FORBIDDEN" },
    });

    const validReport = await app.request("/api/v1/reports", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: "u2",
        sparkId: "generated-1",
        category: "harassment",
        description: "Abusive behavior during call",
      }),
    });

    expect(validReport.status).toBe(201);

    const listReports = await app.request("/api/v1/reports", {
      headers: authHeaders("dev-u1"),
    });

    expect(listReports.status).toBe(200);
    expect(await listReports.json()).toMatchObject({
      reports: [{ reportedUserId: "u2", sparkId: "generated-1", status: "open" }],
    });
  });

  it("returns only display fields for friends and never leaks the partner account identity", async () => {
    const users = createInMemoryUserRepository([makeUser("u1"), makeUser("u2")]);

    const friendships = createInMemoryFriendshipRepository([
      {
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T00:00:00.000Z",
        removedAt: null,
      },
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
    });

    const friendsRes = await app.request("/api/v1/friends", {
      headers: authHeaders("dev-u1"),
    });

    expect(friendsRes.status).toBe(200);

    expect(await friendsRes.json()).toEqual({
      friends: [
        {
          friendshipId: "u1:u2",
          user: { id: "u2", displayName: "u2" },
          bio: null,
          avatarUrl: null,
          connectedAt: "2026-06-01T00:00:00.000Z",
        },
      ],
    });
  });
});
