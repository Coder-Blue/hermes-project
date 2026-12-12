import { describe, expect, it } from "vitest";
import { createRealtimeServerApp } from "../../src/app.js";
import { createDevSfuTokenIssuer } from "../../src/realtime/sfu.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { UserRecord } from "../../src/types/domain.js";
import type { OutboundRealtimeFrame, RealtimeTransport } from "../../src/types/realtime.js";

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

  // SAFETY: Test routes return JSON payloads matching the endpoint contract asserted below.
  return payload as T;
}

function verifiedUser(id: string, displayName: string): UserRecord {
  return {
    id,
    email: `${id}@hermes.example`,
    phoneNumber: null,
    signInProvider: "google.com",
    displayName,
    birthDate: "1998-05-15",
    isSuspended: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function createTestHarness(options: { enableSfu?: boolean } = {}) {
  let nowMs = Date.parse("2026-12-12T10:00:00.000Z");
  let idCounter = 0;

  const clock = () => new Date(nowMs);

  const userRepository = createInMemoryUserRepository([
    verifiedUser("u-1", "An"),
    verifiedUser("u-2", "Binh"),
    verifiedUser("u-3", "Chi"),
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
        if (token === "u-1" || token === "u-2" || token === "u-3") {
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
    sfuTokenIssuer: options.enableSfu ? createDevSfuTokenIssuer({ clock }) : null,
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

  async function connectSocket(uid: string): Promise<{
    connectionId: string;
    frames: OutboundRealtimeFrame[];
  }> {
    const frames: OutboundRealtimeFrame[] = [];

    const transport: RealtimeTransport = {
      send(payload: string) {
        const parsed: unknown = JSON.parse(payload);

        // SAFETY: RealtimeHub only sends serialized OutboundRealtimeFrame values to transport.send.
        frames.push(parsed as OutboundRealtimeFrame);
      },
      close() {},
    };

    const reg = await runtime.realtimeHub.register({
      userId: uid,
      transport,
    });

    if (!reg.ok) {
      throw new Error(`Socket registration failed for ${uid}: ${reg.reason}`);
    }

    return {
      connectionId: reg.connectionId,
      frames,
    };
  }

  return {
    app: runtime.app,
    hub: runtime.realtimeHub,
    seedFriendship,
    connectSocket,
    advanceSeconds(seconds: number) {
      nowMs += seconds * 1_000;
    },
  };
}

describe("direct calls and room SFU tokens (M8)", () => {
  it("supports invite idempotency, accept, WebRTC call signaling, and end", async () => {
    const h = createTestHarness();
    await h.seedFriendship("u-1", "u-2");

    const sock1 = await h.connectSocket("u-1");
    const sock2 = await h.connectSocket("u-2");

    const nonFriendInvite = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "inv-non-friend"),
      body: JSON.stringify({ calleeId: "u-3" }),
    });

    expect(nonFriendInvite.status).toBe(403);

    const nonFriendError = await readJson<{ error: { code: string } }>(nonFriendInvite);

    expect(nonFriendError.error.code).toBe("NOT_FRIENDS");

    const inviteRes = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "inv-1"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    expect(inviteRes.status).toBe(201);

    const inviteBody = await readJson<{ call: { id: string; state: string } }>(inviteRes);

    expect(inviteBody.call.state).toBe("ringing");

    const callId = inviteBody.call.id;

    // Idempotent replay returns same call
    const replayRes = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "inv-1"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    expect(replayRes.status).toBe(201);

    const replayBody = await readJson<{ call: { id: string } }>(replayRes);

    expect(replayBody.call.id).toBe(callId);

    // Signaling before accept is rejected with CALL_NOT_ACTIVE
    await h.hub.handleInboundMessage(
      sock1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "call",
        targetId: callId,
        toUserId: "u-2",
        sdp: "v=0-early",
      }),
    );

    expect(sock1.frames.at(-1)).toMatchObject({
      type: "error",
      code: "CALL_NOT_ACTIVE",
    });

    // Caller cannot accept own call
    const callerAccept = await h.app.request(`/api/v1/calls/${callId}/accept`, {
      method: "POST",
      headers: authHeader("u-1"),
    });

    expect(callerAccept.status).toBe(403);

    // Callee accepts call
    const acceptRes = await h.app.request(`/api/v1/calls/${callId}/accept`, {
      method: "POST",
      headers: authHeader("u-2"),
    });

    expect(acceptRes.status).toBe(200);

    const acceptBody = await readJson<{ call: { state: string } }>(acceptRes);

    expect(acceptBody.call.state).toBe("accepted");

    // WebRTC signaling now relays between caller and callee
    await h.hub.handleInboundMessage(
      sock1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "call",
        targetId: callId,
        toUserId: "u-2",
        sdp: "v=0-offer",
      }),
    );

    expect(sock2.frames.at(-1)).toMatchObject({
      type: "webrtc.offer",
      fromUserId: "u-1",
      targetType: "call",
      targetId: callId,
      sdp: "v=0-offer",
    });

    // End call
    const endRes = await h.app.request(`/api/v1/calls/${callId}/end`, {
      method: "POST",
      headers: authHeader("u-1"),
    });

    expect(endRes.status).toBe(200);

    const endBody = await readJson<{ call: { state: string; endReason: string } }>(endRes);

    expect(endBody.call).toMatchObject({
      state: "ended",
      endReason: "completed",
    });
  });

  it("transitions timed-out ringing calls to missed and auto-ends calls on block or unfriend", async () => {
    const h = createTestHarness();
    await h.seedFriendship("u-1", "u-2");
    await h.seedFriendship("u-2", "u-3");

    const invite1 = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-1", "inv-timeout"),
      body: JSON.stringify({ calleeId: "u-2" }),
    });

    const invite1Body = await readJson<{ call: { id: string } }>(invite1);
    const call1Id = invite1Body.call.id;

    h.advanceSeconds(31);

    const lateAccept = await h.app.request(`/api/v1/calls/${call1Id}/accept`, {
      method: "POST",
      headers: authHeader("u-2"),
    });

    expect(lateAccept.status).toBe(409);

    const lateAcceptBody = await readJson<{ error: { code: string } }>(lateAccept);

    expect(lateAcceptBody.error.code).toBe("CALL_NOT_RINGING");

    const missedCallRes = await h.app.request(`/api/v1/calls/${call1Id}`, {
      headers: authHeader("u-1"),
    });

    const missedCallBody = await readJson<{ call: { state: string; endReason: string } }>(
      missedCallRes,
    );

    expect(missedCallBody.call).toMatchObject({
      state: "missed",
      endReason: "missed",
    });

    const activeAfterMiss = await h.app.request("/api/v1/calls/active", {
      headers: authHeader("u-1"),
    });

    const activeBody = await readJson<{ call: unknown }>(activeAfterMiss);

    expect(activeBody.call).toBeNull();

    // Start second call and block mid-call
    const invite2 = await h.app.request("/api/v1/calls", {
      method: "POST",
      headers: jsonHeaders("u-2", "inv-block"),
      body: JSON.stringify({ calleeId: "u-3" }),
    });

    const invite2Body = await readJson<{ call: { id: string } }>(invite2);
    const call2Id = invite2Body.call.id;

    await h.app.request(`/api/v1/calls/${call2Id}/accept`, {
      method: "POST",
      headers: authHeader("u-3"),
    });

    const blockRes = await h.app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: jsonHeaders("u-3", "blk-1"),
      body: JSON.stringify({ userId: "u-2" }),
    });

    expect(blockRes.status).toBe(200);

    const callAfterBlock = await h.app.request(`/api/v1/calls/${call2Id}`, {
      headers: authHeader("u-2"),
    });

    const callAfterBlockBody = await readJson<{ call: { state: string; endReason: string } }>(
      callAfterBlock,
    );

    expect(callAfterBlockBody.call).toMatchObject({
      state: "ended",
      endReason: "blocked",
    });
  });

  it("issues room-scoped SFU tokens only to active room participants and returns 503 when SFU is unconfigured", async () => {
    const unconfigured = createTestHarness({ enableSfu: false });

    const unconfiguredRoom = await unconfigured.app.request("/api/v1/rooms", {
      method: "POST",
      headers: jsonHeaders("u-1"),
      body: JSON.stringify({ title: "No SFU Room" }),
    });

    const unconfiguredRoomBody = await readJson<{ room: { id: string } }>(unconfiguredRoom);

    const unconfiguredRes = await unconfigured.app.request(
      `/api/v1/rooms/${unconfiguredRoomBody.room.id}/sfu-token`,
      {
        method: "POST",
        headers: authHeader("u-1"),
      },
    );

    expect(unconfiguredRes.status).toBe(503);

    const unconfiguredError = await readJson<{ error: { code: string } }>(unconfiguredRes);

    expect(unconfiguredError.error.code).toBe("SFU_NOT_CONFIGURED");

    const h = createTestHarness({ enableSfu: true });

    const createRoom = await h.app.request("/api/v1/rooms", {
      method: "POST",
      headers: jsonHeaders("u-1"),
      body: JSON.stringify({ title: "Group SFU Room" }),
    });

    const roomBody = await readJson<{ room: { id: string } }>(createRoom);
    const roomId = roomBody.room.id;

    // Non-participant is refused
    const outsiderToken = await h.app.request(`/api/v1/rooms/${roomId}/sfu-token`, {
      method: "POST",
      headers: authHeader("u-2"),
    });

    expect(outsiderToken.status).toBe(403);

    const outsiderError = await readJson<{ error: { code: string } }>(outsiderToken);

    expect(outsiderError.error.code).toBe("NOT_ROOM_PARTICIPANT");

    // Owner gets short-lived SFU token grant
    const ownerToken = await h.app.request(`/api/v1/rooms/${roomId}/sfu-token`, {
      method: "POST",
      headers: authHeader("u-1"),
    });

    expect(ownerToken.status).toBe(200);

    const tokenBody = await readJson<{
      grant: { token: string; ttlSeconds: number; provider: string; verifiable: boolean };
    }>(ownerToken);

    expect(tokenBody.grant.token.length).toBeGreaterThan(20);
    expect(tokenBody.grant.ttlSeconds).toBe(300);
    expect(tokenBody.grant.provider).toBe("development");
    expect(tokenBody.grant.verifiable).toBe(false);
  });
});
