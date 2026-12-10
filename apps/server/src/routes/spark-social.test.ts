import { describe, expect, it } from "vitest";
import { createServerBundle } from "../app.js";
import type { Clock } from "../domain/age-gate.js";
import type { AuthPrincipal, TokenVerifier } from "../middleware/auth.js";

function createMultiUserApp() {
  let step = 0;

  const clock: Clock = {
    nowIso: () => {
      step += 1;
      const seconds = String(step).padStart(2, "0");

      return `2026-12-10T07:00:${seconds}.000Z`;
    },
    todayUtc: () => ({ year: 2026, month: 12, day: 10 }),
  };

  const users = new Map<string, AuthPrincipal>([
    [
      "token-alice",
      {
        uid: "alice",
        email: "alice@example.com",
        phoneNumber: null,
        signInProvider: "password",
      },
    ],
    [
      "token-bob",
      {
        uid: "bob",
        email: "bob@example.com",
        phoneNumber: null,
        signInProvider: "password",
      },
    ],
  ]);

  const tokenVerifier: TokenVerifier = {
    async verifyIdToken(token: string) {
      return users.get(token) ?? null;
    },
  };

  const bundle = createServerBundle({ clock, tokenVerifier });

  return bundle;
}

async function onboardUser(
  app: ReturnType<typeof createServerBundle>["app"],
  token: string,
  displayName: string,
) {
  const res = await app.request("/api/v1/auth/verify-age", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      dateOfBirth: "2000-01-01",
      displayName,
    }),
  });

  expect(res.status).toBe(200);
}

describe("spark, connect, friends, chat, block, and reports", () => {
  it("runs the full spark -> mutual connect -> chat -> report -> block flow", async () => {
    const { app } = createMultiUserApp();

    await onboardUser(app, "token-alice", "Alice");
    await onboardUser(app, "token-bob", "Bob");

    const aliceJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-alice",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateModeEnabled: false }),
    });

    expect(aliceJoin.status).toBe(200);
    expect(await aliceJoin.json()).toEqual({
      status: "queued",
      dateModeEnabled: false,
    });

    const bobJoin = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-bob",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ dateModeEnabled: false }),
    });

    expect(bobJoin.status).toBe(200);
    const bobMatch = await bobJoin.json();

    expect(bobMatch.status).toBe("matched");
    const sparkId = bobMatch.session.id;

    const activateRes = await app.request(`/api/v1/spark/${sparkId}/activate`, {
      method: "POST",
      headers: { Authorization: "Bearer token-alice" },
    });

    expect(activateRes.status).toBe(200);
    expect((await activateRes.json()).session.state).toBe("active");

    const endRes = await app.request(`/api/v1/spark/${sparkId}/end`, {
      method: "POST",
      headers: { Authorization: "Bearer token-alice" },
    });

    expect(endRes.status).toBe(200);
    expect((await endRes.json()).session.state).toBe("ended");

    const aliceDecision = await app.request(`/api/v1/spark/${sparkId}/decision`, {
      method: "POST",
      headers: {
        Authorization: "Bearer token-alice",
        "Idempotency-Key": "dec-alice-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ decision: "accepted" }),
    });

    expect(aliceDecision.status).toBe(200);
    expect((await aliceDecision.json()).mutual).toBe(false);

    const bobDecision = await app.request(`/api/v1/spark/${sparkId}/decision`, {
      method: "POST",
      headers: {
        Authorization: "Bearer token-bob",
        "Idempotency-Key": "dec-bob-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ decision: "accepted" }),
    });

    expect(bobDecision.status).toBe(200);
    const bobDecisionBody = await bobDecision.json();

    expect(bobDecisionBody.mutual).toBe(true);
    const conversationId = bobDecisionBody.conversationId;

    // Idempotent replay returns same result.
    const bobReplay = await app.request(`/api/v1/spark/${sparkId}/decision`, {
      method: "POST",
      headers: {
        Authorization: "Bearer token-bob",
        "Idempotency-Key": "dec-bob-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ decision: "accepted" }),
    });

    expect(await bobReplay.json()).toEqual(bobDecisionBody);

    // Friends list includes Bob for Alice.
    const friendsRes = await app.request("/api/v1/friends", {
      headers: { Authorization: "Bearer token-alice" },
    });

    expect(friendsRes.status).toBe(200);
    const friendsBody = await friendsRes.json();

    expect(friendsBody.friends).toHaveLength(1);
    expect(friendsBody.friends[0].friendUserId).toBe("bob");

    // Send 2 messages and paginate with cursor.
    const msg1 = await app.request(`/api/v1/chat/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: {
        Authorization: "Bearer token-alice",
        "Idempotency-Key": "msg-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: "Chào Bob!" }),
    });

    expect(msg1.status).toBe(201);

    const msg2 = await app.request(`/api/v1/chat/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: {
        Authorization: "Bearer token-alice",
        "Idempotency-Key": "msg-2",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: "Rất vui được kết bạn!" }),
    });

    expect(msg2.status).toBe(201);

    const page1 = await app.request(
      `/api/v1/chat/conversations/${conversationId}/messages?limit=1`,
      { headers: { Authorization: "Bearer token-bob" } },
    );

    expect(page1.status).toBe(200);
    const page1Body = await page1.json();

    expect(page1Body.items).toHaveLength(1);
    expect(page1Body.nextCursor).not.toBeNull();

    const readRes = await app.request(`/api/v1/chat/conversations/${conversationId}/read`, {
      method: "POST",
      headers: { Authorization: "Bearer token-bob" },
    });

    expect(readRes.status).toBe(200);
    expect((await readRes.json()).updatedCount).toBe(2);

    // Report Bob.
    const reportRes = await app.request("/api/v1/reports", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-alice",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reportedId: "bob",
        sparkId,
        category: "spam",
        description: "Gửi tin nhắn lặp lại",
      }),
    });

    expect(reportRes.status).toBe(201);

    // Block Bob -> removes friendship and blocks chat.
    const blockRes = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-alice",
        "Idempotency-Key": "block-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ userId: "bob" }),
    });

    expect(blockRes.status).toBe(201);

    const chatAfterBlock = await app.request(
      `/api/v1/chat/conversations/${conversationId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer token-bob",
          "Idempotency-Key": "msg-3",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ body: "Alo" }),
      },
    );

    expect(chatAfterBlock.status).toBe(403);
  });
});
