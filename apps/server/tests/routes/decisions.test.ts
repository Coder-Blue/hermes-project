import { describe, expect, it } from "vitest";
import { type DomainEvent, getFriendPartnerId } from "../../src/domain/social.js";
import type { UserRecord } from "../../src/domain/user.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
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

describe("connect decisions", () => {
  it("requires ended state, enforces decision window, creates one friendship/conversation on mutual accept, and hides partner decisions", async () => {
    const users = createInMemoryUserRepository([makeUser("u1"), makeUser("u2"), makeUser("u3")]);
    const friendships = createInMemoryFriendshipRepository();
    const conversations = createInMemoryConversationRepository();
    const events: DomainEvent[] = [];

    let nowMs = Date.parse("2026-06-01T00:00:00.000Z");

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      conversationRepository: conversations,
      decisionWindowSeconds: 600,
      clock: () => new Date(nowMs),
      idGenerator: () => "spark-dec-1",
      onEvent: (event) => {
        events.push(event);
      },
    });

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

    const beforeEnd = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u1-early",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(beforeEnd.status).toBe(409);
    expect(await beforeEnd.json()).toMatchObject({ error: { code: "SPARK_NOT_ENDED" } });

    nowMs += 60_000;

    const endRes = await app.request("/api/v1/spark/sessions/spark-dec-1/end", {
      method: "POST",
      headers: authHeaders("dev-u1"),
    });

    expect(endRes.status).toBe(200);

    expect(events).toEqual([
      {
        type: "spark.ended",
        sparkId: "spark-dec-1",
        endedBy: "u1",
        reason: "completed",
        recipientIds: expect.arrayContaining(["u1", "u2"]),
        occurredAt: "2026-06-01T00:01:00.000Z",
      },
    ]);
    events.length = 0;

    // Outsider cannot submit decision on someone else's Spark
    const outsiderRes = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u3"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u3-outsider",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(outsiderRes.status).toBe(404);

    const u1Accept = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u1-1",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(u1Accept.status).toBe(200);

    const u1Body = await u1Accept.json();

    expect(u1Body).toEqual({
      decision: {
        sparkId: "spark-dec-1",
        decision: "accept",
        decidedAt: "2026-06-01T00:01:00.000Z",
      },
    });

    // One-sided acceptance creates no friendship and no event
    await expect(friendships.listByUserId("u1")).resolves.toEqual([]);
    expect(events).toHaveLength(0);

    // Reusing idempotency key with different payload fails with IDEMPOTENCY_KEY_REUSED
    const reusedConflict = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u1-1",
      },
      body: JSON.stringify({ decision: "decline" }),
    });

    expect(reusedConflict.status).toBe(409);
    expect(await reusedConflict.json()).toMatchObject({
      error: { code: "IDEMPOTENCY_KEY_REUSED" },
    });

    // Changing a submitted decision with a new idempotency key fails with DECISION_ALREADY_SUBMITTED
    const conflictingChange = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u1-change",
      },
      body: JSON.stringify({ decision: "decline" }),
    });

    expect(conflictingChange.status).toBe(409);
    expect(await conflictingChange.json()).toMatchObject({
      error: { code: "DECISION_ALREADY_SUBMITTED" },
    });

    // Duplicate acceptance with a new key is idempotent
    const dupAccept = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u1-2",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(dupAccept.status).toBe(200);

    // Partner accepts inside the window -> creates exactly one friendship and one conversation
    nowMs += 300_000;

    const u2Accept = await app.request("/api/v1/spark/sessions/spark-dec-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u2"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-u2-1",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(u2Accept.status).toBe(200);
    await expect(friendships.listByUserId("u1")).resolves.toHaveLength(1);
    await expect(conversations.listByUserId("u1")).resolves.toHaveLength(1);
    expect(events).toEqual([
      {
        type: "friendship.created",
        friendshipId: "u1:u2",
        conversationId: "conv_u1:u2",
        userIds: ["u1", "u2"],
        occurredAt: "2026-06-01T00:06:00.000Z",
      },
    ]);

    const friendsRes = await app.request("/api/v1/friends", {
      headers: authHeaders("dev-u1"),
    });

    expect(friendsRes.status).toBe(200);
    expect(await friendsRes.json()).toMatchObject({
      friends: [{ friendshipId: "u1:u2", user: { id: "u2" } }],
    });

    expect(
      getFriendPartnerId(
        {
          id: "u1:u2",
          userLow: "u1",
          userHigh: "u2",
          createdAt: "2026-06-01T00:06:00.000Z",
          removedAt: null,
        },
        "u2",
      ),
    ).toBe("u1");
    expect(
      getFriendPartnerId(
        {
          id: "u1:u2",
          userLow: "u1",
          userHigh: "u2",
          createdAt: "2026-06-01T00:06:00.000Z",
          removedAt: null,
        },
        "outsider",
      ),
    ).toBeNull();
  });

  it("rejects decisions after the window closes and prevents friendship when blocked mutual acceptance occurs", async () => {
    const users = createInMemoryUserRepository([makeUser("u1"), makeUser("u2"), makeUser("u3")]);
    const friendships = createInMemoryFriendshipRepository();
    const blocks = createInMemoryBlockRepository();

    let nowMs = Date.parse("2026-06-01T00:00:00.000Z");
    let seq = 0;

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      blockRepository: blocks,
      decisionWindowSeconds: 60,
      clock: () => new Date(nowMs),
      idGenerator: () => `spark-win-${++seq}`,
    });

    // Session 1: expires after 60s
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

    await app.request("/api/v1/spark/sessions/spark-win-1/end", {
      method: "POST",
      headers: authHeaders("dev-u1"),
    });

    nowMs += 61_000;

    const expiredRes = await app.request("/api/v1/spark/sessions/spark-win-1/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "exp-1",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(expiredRes.status).toBe(409);
    expect(await expiredRes.json()).toMatchObject({
      error: { code: "DECISION_WINDOW_CLOSED" },
    });

    // Session 2: u1 accepts, u3 blocks u1, then u3 accepts -> no friendship created
    await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-u3"), "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    await app.request("/api/v1/spark/sessions/spark-win-2/end", {
      method: "POST",
      headers: authHeaders("dev-u1"),
    });

    await app.request("/api/v1/spark/sessions/spark-win-2/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "blk-dec-1",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u3"),
        "Content-Type": "application/json",
        "Idempotency-Key": "blk-u3-u1",
      },
      body: JSON.stringify({ userId: "u1" }),
    });

    const blockedMutual = await app.request("/api/v1/spark/sessions/spark-win-2/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u3"),
        "Content-Type": "application/json",
        "Idempotency-Key": "blk-dec-2",
      },
      body: JSON.stringify({ decision: "accept" }),
    });

    expect(blockedMutual.status).toBe(200);
    await expect(friendships.listByUserId("u1")).resolves.toEqual([]);
  });
});
