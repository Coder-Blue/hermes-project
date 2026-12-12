import { describe, expect, it } from "vitest";
import { createRealtimeServerApp } from "../../src/app.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryCallRepository } from "../../src/repositories/call-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { createCallService } from "../../src/services/call-service.js";
import { createIdempotencyStore } from "../../src/lib/idempotency.js";
import type { UserRecord } from "../../src/types/domain.js";

function authHeader(uid: string) {
  return {
    Authorization: `Bearer ${uid}`,
  };
}

function jsonHeaders(uid: string, idempotencyKey?: string) {
  if (idempotencyKey === undefined) {
    return {
      Authorization: `Bearer ${uid}`,
      "Content-Type": "application/json",
    };
  }

  return {
    Authorization: `Bearer ${uid}`,
    "Content-Type": "application/json",
    "Idempotency-Key": idempotencyKey,
  };
}

async function readJson<T>(response: Response): Promise<T> {
  const payload: unknown = await response.json();

  // SAFETY: Route handlers return JSON responses conforming to the asserted schema.
  return payload as T;
}

function verifiedUser(id: string, displayName: string, isSuspended = false): UserRecord {
  return {
    id,
    email: `${id}@hermes.example`,
    phoneNumber: null,
    signInProvider: "google.com",
    displayName,
    birthDate: "1998-05-15",
    isSuspended,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function createHarness() {
  let nowMs = Date.parse("2026-12-12T10:00:00.000Z");
  let idCounter = 0;

  const clock = () => new Date(nowMs);

  const userRepository = createInMemoryUserRepository([
    verifiedUser("u-1", "An"),
    verifiedUser("u-2", "Binh"),
    verifiedUser("u-3", "Chi"),
    verifiedUser("u-4", "Dung"),
    verifiedUser("u-sus", "Suspended", true),
  ]);

  const friendshipRepository = createInMemoryFriendshipRepository();
  const blockRepository = createInMemoryBlockRepository();

  const runtime = createRealtimeServerApp({
    envSource: {
      NODE_ENV: "test",
      CALL_RING_TIMEOUT_SECONDS: "30",
    },
    tokenVerifier: {
      async verifyIdToken(token: string) {
        if (token === "u-1" || token === "u-2" || token === "u-3" || token === "u-4") {
          return {
            uid: token,
            email: `${token}@hermes.example`,
            phoneNumber: null,
            signInProvider: "google.com",
          };
        }

        return null;
      },
    },
    userRepository,
    friendshipRepository,
    blockRepository,
    clock,
    idGenerator: () => {
      idCounter += 1;

      return `id-${idCounter}`;
    },
  });

  async function seedFriendship(userA: string, userB: string): Promise<void> {
    const [userLow, userHigh] = userA < userB ? [userA, userB] : [userB, userA];

    await friendshipRepository.createIfAbsent({
      id: `fr-${userLow}-${userHigh}`,
      userLow,
      userHigh,
      createdAt: "2026-12-10T00:00:00.000Z",
      removedAt: null,
    });
  }

  return {
    app: runtime.app,
    blockRepository,
    friendshipRepository,
    seedFriendship,
    advanceSeconds(seconds: number) {
      nowMs += seconds * 1_000;
    },
  };
}

describe("direct calls refusal paths, decline, cancel, and sweep (M8)", () => {
  it("enforces self-call, missing/suspended callee, blocked pair, and idempotency reuse", async () => {
    const h = createHarness();
    await h.seedFriendship("u-1", "u-2");

    const selfCall = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "self-1"),
      body: JSON.stringify({ calleeId: "u-1" }),
    });

    expect(selfCall.status).toBe(400);

    const selfBody = await readJson<{ error: { code: string } }>(selfCall);

    expect(selfBody.error.code).toBe("CANNOT_CALL_SELF");

    const missingCallee = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "missing-1"),
      body: JSON.stringify({ calleeId: "u-unknown" }),
    });

    expect(missingCallee.status).toBe(404);

    const missingBody = await readJson<{ error: { code: string } }>(missingCallee);

    expect(missingBody.error.code).toBe("USER_NOT_FOUND");

    const suspendedCallee = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "sus-1"),
      body: JSON.stringify({ calleeId: "u-sus" }),
    });

    expect(suspendedCallee.status).toBe(404);

    await h.blockRepository.block({
      blockerId: "u-2",
      blockedId: "u-1",
      createdAt: "2026-12-12T09:00:00.000Z",
    });

    const blockedInvite = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "blk-inv"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    expect(blockedInvite.status).toBe(403);

    const blockedBody = await readJson<{ error: { code: string } }>(blockedInvite);

    expect(blockedBody.error.code).toBe("PAIR_BLOCKED");

    // Reuse idempotency key with different payload
    const reusedKey = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "blk-inv"),
      body: JSON.stringify({ calleeId: "u-3" }),
    });

    expect(reusedKey.status).toBe(409);

    const reusedBody = await readJson<{ error: { code: string } }>(reusedKey);

    expect(reusedBody.error.code).toBe("IDEMPOTENCY_KEY_REUSED");
  });

  it("enforces single active call per user (CALLER_BUSY and CALLEE_BUSY) and participant isolation", async () => {
    const h = createHarness();
    await h.seedFriendship("u-1", "u-2");
    await h.seedFriendship("u-1", "u-3");
    await h.seedFriendship("u-4", "u-2");

    const invite = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "busy-1"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    expect(invite.status).toBe(201);

    const inviteBody = await readJson<{ call: { id: string } }>(invite);
    const callId = inviteBody.call.id;

    // Active call visible to both participants, null to outsider
    const activeU1 = await h.app.request("/api/v1/calls/active", {
      headers: authHeader("u-1"),
    });

    expect((await readJson<{ call: { id: string } }>(activeU1)).call.id).toBe(callId);

    const activeU4 = await h.app.request("/api/v1/calls/active", {
      headers: authHeader("u-4"),
    });

    expect((await readJson<{ call: unknown }>(activeU4)).call).toBeNull();

    // Outsider cannot inspect call
    const outsiderGet = await h.app.request(`/api/v1/calls/${callId}`, {
      headers: authHeader("u-4"),
    });

    expect(outsiderGet.status).toBe(403);

    const outsiderBody = await readJson<{ error: { code: string } }>(outsiderGet);

    expect(outsiderBody.error.code).toBe("NOT_CALL_PARTICIPANT");

    // Unknown call returns 404
    const unknownGet = await h.app.request("/api/v1/calls/missing-call-id", {
      headers: authHeader("u-1"),
    });

    expect(unknownGet.status).toBe(404);

    // Caller cannot start a second call while ringing
    const callerBusy = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "busy-2"),
      body: JSON.stringify({ calleeId: "u-3" }),
    });

    expect(callerBusy.status).toBe(409);
    expect((await readJson<{ error: { code: string } }>(callerBusy)).error.code).toBe(
      "CALLER_BUSY",
    );

    // Another friend cannot call busy callee
    const calleeBusy = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-4", "busy-3"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    expect(calleeBusy.status).toBe(409);
    expect((await readJson<{ error: { code: string } }>(calleeBusy)).error.code).toBe(
      "CALLEE_BUSY",
    );
  });

  it("supports callee decline, caller cancel while ringing, unfriend mid-call, and terminal call refusals", async () => {
    const h = createHarness();
    await h.seedFriendship("u-1", "u-2");
    await h.seedFriendship("u-2", "u-3");

    // 1. Callee declines ringing call
    const inv1 = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "dec-1"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    const call1Id = (await readJson<{ call: { id: string } }>(inv1)).call.id;

    // Caller cannot decline own call
    const callerDecline = await h.app.request(`/api/v1/calls/${call1Id}/decline`, {
      method: "POST",
      headers: authHeader("u-1"),
    });

    expect(callerDecline.status).toBe(403);
    expect((await readJson<{ error: { code: string } }>(callerDecline)).error.code).toBe(
      "NOT_CALL_CALLEE",
    );

    const declineRes = await h.app.request(`/api/v1/calls/${call1Id}/decline`, {
      method: "POST",
      headers: authHeader("u-2"),
    });

    expect(declineRes.status).toBe(200);
    expect(
      (await readJson<{ call: { state: string; endReason: string } }>(declineRes)).call,
    ).toMatchObject({
      state: "declined",
      endReason: "declined",
    });

    // Ending an already declined call returns CALL_ALREADY_ENDED
    const endDeclined = await h.app.request(`/api/v1/calls/${call1Id}/end`, {
      method: "POST",
      headers: authHeader("u-1"),
    });

    expect(endDeclined.status).toBe(409);
    expect((await readJson<{ error: { code: string } }>(endDeclined)).error.code).toBe(
      "CALL_ALREADY_ENDED",
    );

    // 2. Caller cancels while ringing via /end -> endReason: "cancelled"
    const inv2 = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "can-1"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    const call2Id = (await readJson<{ call: { id: string } }>(inv2)).call.id;

    const cancelRes = await h.app.request(`/api/v1/calls/${call2Id}/end`, {
      method: "POST",
      headers: authHeader("u-1"),
    });

    expect(cancelRes.status).toBe(200);
    expect(
      (await readJson<{ call: { state: string; endReason: string } }>(cancelRes)).call,
    ).toMatchObject({
      state: "ended",
      endReason: "cancelled",
    });

    // 3. Unfriend during active call terminates call with endReason: "unfriended"
    const inv3 = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-2", "unf-1"),
      body: JSON.stringify({ calleeId: "u-3" }),
    });

    const call3Id = (await readJson<{ call: { id: string } }>(inv3)).call.id;

    await h.app.request(`/api/v1/calls/${call3Id}/accept`, {
      method: "POST",
      headers: authHeader("u-3"),
    });

    const unfriendRes = await h.app.request("/api/v1/friends/u-3", {
      method: "DELETE",
      headers: authHeader("u-2"),
    });

    expect(unfriendRes.status).toBe(200);

    const call3AfterUnfriend = await h.app.request(`/api/v1/calls/${call3Id}`, {
      headers: authHeader("u-2"),
    });

    expect(
      (await readJson<{ call: { state: string; endReason: string } }>(call3AfterUnfriend)).call,
    ).toMatchObject({
      state: "ended",
      endReason: "unfriended",
    });
  });

  it("sweeps expired ringing calls into missed state and emits call.missed events", async () => {
    let nowMs = Date.parse("2026-12-12T10:00:00.000Z");
    const clock = () => new Date(nowMs);
    const events: string[] = [];

    const users = createInMemoryUserRepository([
      verifiedUser("u-1", "An"),
      verifiedUser("u-2", "Binh"),
    ]);

    const friendships = createInMemoryFriendshipRepository();
    const blocks = createInMemoryBlockRepository();
    const calls = createInMemoryCallRepository();

    await friendships.createIfAbsent({
      id: "fr-u-1-u-2",
      userLow: "u-1",
      userHigh: "u-2",
      createdAt: "2026-12-10T00:00:00.000Z",
      removedAt: null,
    });

    const callService = createCallService({
      users,
      friendships,
      blocks,
      calls,
      idempotency: createIdempotencyStore({ clock }),
      clock,
      idGenerator: () => "call-sweep-1",
      ringTimeoutSeconds: 15,
      onEvent(event) {
        events.push(event.type);
      },
    });

    const invited = await callService.inviteCall(
      {
        uid: "u-1",
        email: "u-1@hermes.example",
        phoneNumber: null,
        signInProvider: "google.com",
      },
      { calleeId: "u-2", idempotencyKey: "sweep-key-1" },
    );

    expect(invited.ok).toBe(true);

    nowMs += 20_000;

    const missedCount = await callService.sweepExpiredCalls();

    expect(missedCount).toBe(1);
    expect(events).toEqual(["call.invited", "call.missed"]);
  });
});
