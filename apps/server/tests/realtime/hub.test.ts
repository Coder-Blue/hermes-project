import { describe, expect, it } from "vitest";
import { createRealtimeHub } from "../../src/realtime/hub.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryQueueRepository } from "../../src/repositories/queue-repository.js";
import { createInMemoryRoomRepository } from "../../src/repositories/room-repository.js";
import { createInMemorySparkRepository } from "../../src/repositories/spark-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { OutboundRealtimeFrame } from "../../src/types/realtime.js";
import { createMockTransport, makeUser } from "./hub-fixtures.js";

describe("realtime hub", () => {
  it("rejects suspended or unverified users during connection registration", async () => {
    const users = createInMemoryUserRepository([
      makeUser("suspended-1", { isSuspended: true }),
      makeUser("unverified-1", { birthDate: null }),
    ]);

    const hub = createRealtimeHub({
      users,
      queue: createInMemoryQueueRepository(),
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships: createInMemoryFriendshipRepository(),
      blocks: createInMemoryBlockRepository(),
      clock: () => new Date("2026-06-01T10:00:00.000Z"),
      idGenerator: () => "conn-1",
    });

    const t1 = createMockTransport();
    const res1 = await hub.register({ userId: "suspended-1", transport: t1 });

    expect(res1).toEqual({ ok: false, reason: "ACCOUNT_SUSPENDED" });
    expect(t1.closedWith?.code).toBe(1008);
    expect(t1.sent[0]).toMatchObject({ type: "error", code: "ACCOUNT_SUSPENDED" });

    const t2 = createMockTransport();
    const res2 = await hub.register({ userId: "unverified-1", transport: t2 });

    expect(res2).toEqual({ ok: false, reason: "AGE_VERIFICATION_REQUIRED" });
    expect(t2.closedWith?.code).toBe(1008);
  });

  it("relays frames through an attached relay and delivers remote frames locally", async () => {
    const users = createInMemoryUserRepository([makeUser("u1")]);

    const hub = createRealtimeHub({
      users,
      queue: createInMemoryQueueRepository(),
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships: createInMemoryFriendshipRepository(),
      blocks: createInMemoryBlockRepository(),
      clock: () => new Date("2026-06-01T10:00:00.000Z"),
      idGenerator: () => "conn-relay-1",
    });

    const transport = createMockTransport();
    await hub.register({ userId: "u1", transport });
    const published: Array<{ userId: string; frame: OutboundRealtimeFrame }> = [];

    hub.attachRelay({
      async publish(userId, frame) {
        published.push({ userId, frame });
      },
      async close() {},
    });

    await hub.publishDomainEvent({
      type: "room.ended",
      roomId: "room-1",
      endedBy: "u1",
      recipientIds: ["u1"],
      occurredAt: "2026-06-01T10:00:00.000Z",
    });

    expect(transport.sent.filter((frame) => frame.type === "domain.event")).toHaveLength(0);
    expect(published).toHaveLength(1);
    expect(published[0]?.userId).toBe("u1");

    const relayed = published[0];

    if (relayed === undefined) {
      throw new Error("relay did not publish a frame");
    }

    hub.deliverRelayedFrame(relayed.userId, JSON.stringify(relayed.frame));
    expect(transport.sent.at(-1)).toMatchObject({ type: "domain.event" });
  });

  it("manages presence leases across multiple tabs, heartbeats, friend notifications, and idle sweeps", async () => {
    let nowMs = Date.parse("2026-06-01T10:00:00.000Z");
    let seq = 0;

    const users = createInMemoryUserRepository([makeUser("u1"), makeUser("u2"), makeUser("u3")]);
    const queue = createInMemoryQueueRepository();
    const friendships = createInMemoryFriendshipRepository();
    const blocks = createInMemoryBlockRepository();

    await friendships.createIfAbsent({
      id: "u1__u2",
      userLow: "u1",
      userHigh: "u2",
      createdAt: "2026-06-01T09:30:00.000Z",
      removedAt: null,
    });

    await friendships.createIfAbsent({
      id: "u1__u3",
      userLow: "u1",
      userHigh: "u3",
      createdAt: "2026-06-01T09:30:00.000Z",
      removedAt: null,
    });

    await blocks.block({
      blockerId: "u1",
      blockedId: "u3",
      createdAt: "2026-06-01T09:40:00.000Z",
    });

    const hub = createRealtimeHub({
      users,
      queue,
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships,
      blocks,
      clock: () => new Date(nowMs),
      idGenerator: () => `conn-${++seq}`,
      presenceLeaseMs: 20_000,
      idleTimeoutMs: 30_000,
    });

    const u2Socket = createMockTransport();
    await hub.register({ userId: "u2", transport: u2Socket });

    const u3Socket = createMockTransport();
    await hub.register({ userId: "u3", transport: u3Socket });

    const u1TabA = createMockTransport();
    const regA = await hub.register({ userId: "u1", transport: u1TabA });

    expect(regA.ok).toBe(true);
    expect(u1TabA.sent[0]).toMatchObject({
      type: "connected",
      userId: "u1",
      connectionId: "conn-3",
      leaseExpiresAt: "2026-06-01T10:00:20.000Z",
    });

    expect(u2Socket.sent).toContainEqual({
      v: 1,
      type: "presence.updated",
      userId: "u1",
      online: true,
      updatedAt: "2026-06-01T10:00:00.000Z",
      expiresAt: "2026-06-01T10:00:20.000Z",
    });

    expect(u3Socket.sent.some((frame) => frame.type === "presence.updated")).toBe(false);

    const u1TabB = createMockTransport();
    const regB = await hub.register({ userId: "u1", transport: u1TabB });
    expect(regB.ok).toBe(true);

    if (regA.ok) {
      await hub.unregister(regA.connectionId);
    }

    const presencesWhileTabBOpen = await hub.getUsersPresence(["u1", "u2"]);
    expect(presencesWhileTabBOpen[0]?.online).toBe(true);

    nowMs += 15_000;

    if (regB.ok) {
      await hub.handleInboundMessage(
        regB.connectionId,
        JSON.stringify({ v: 1, type: "presence.heartbeat" }),
      );
    }

    expect(u1TabB.sent.at(-1)).toMatchObject({
      type: "pong",
      leaseExpiresAt: "2026-06-01T10:00:35.000Z",
    });

    nowMs += 21_000;
    const swept = await hub.sweepIdleConnections();

    expect(swept).toBe(3);
    expect(hub.activeConnectionCount()).toBe(0);
    expect(u1TabB.closedWith?.code).toBe(4000);

    const afterSweep = await hub.getUsersPresence(["u1"]);
    expect(afterSweep[0]?.online).toBe(false);
  });

  it("relays authorized WebRTC and room signals while blocking unauthorized, self, or blocked peers", async () => {
    const users = createInMemoryUserRepository([
      makeUser("u1"),
      makeUser("u2"),
      makeUser("u3"),
      makeUser("outsider"),
    ]);

    const sparks = createInMemorySparkRepository([
      {
        id: "spark-1",
        userA: "u1",
        userB: "u2",
        dateMode: false,
        state: "active",
        createdAt: "2026-06-01T10:00:00.000Z",
        endedAt: null,
        endedBy: null,
        endReason: null,
      },
      {
        id: "spark-ended",
        userA: "u1",
        userB: "u2",
        dateMode: false,
        state: "ended",
        createdAt: "2026-06-01T09:00:00.000Z",
        endedAt: "2026-06-01T09:10:00.000Z",
        endedBy: "u1",
        endReason: "completed",
      },
    ]);

    const rooms = createInMemoryRoomRepository([
      {
        room: {
          id: "room-1",
          ownerId: "u1",
          title: "Group",
          state: "active",
          maxParticipants: 5,
          createdAt: "2026-06-01T10:00:00.000Z",
          endedAt: null,
          endedBy: null,
        },
        participants: [
          {
            roomId: "room-1",
            userId: "u1",
            role: "owner",
            joinedAt: "2026-06-01T10:00:00.000Z",
            leftAt: null,
            leaveReason: null,
          },
          {
            roomId: "room-1",
            userId: "u2",
            role: "member",
            joinedAt: "2026-06-01T10:00:10.000Z",
            leftAt: null,
            leaveReason: null,
          },
          {
            roomId: "room-1",
            userId: "u3",
            role: "member",
            joinedAt: "2026-06-01T10:00:20.000Z",
            leftAt: null,
            leaveReason: null,
          },
        ],
      },
    ]);

    const blocks = createInMemoryBlockRepository();
    let seq = 0;

    const hub = createRealtimeHub({
      users,
      queue: createInMemoryQueueRepository(),
      sparks,
      rooms,
      friendships: createInMemoryFriendshipRepository(),
      blocks,
      clock: () => new Date("2026-06-01T10:01:00.000Z"),
      idGenerator: () => `conn-${++seq}`,
    });

    const t1 = createMockTransport();
    const t2 = createMockTransport();
    const t3 = createMockTransport();
    const tOutsider = createMockTransport();

    const r1 = await hub.register({ userId: "u1", transport: t1 });
    await hub.register({ userId: "u2", transport: t2 });
    await hub.register({ userId: "u3", transport: t3 });
    const rOut = await hub.register({ userId: "outsider", transport: tOutsider });

    expect(r1.ok && rOut.ok).toBe(true);

    if (!r1.ok || !rOut.ok) {
      return;
    }

    // 1. Self-signal denied
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u1",
        sdp: "v=0",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "CANNOT_SIGNAL_SELF" });

    // 2. Authorized Spark offer, answer, and ICE relay + Room peer offer
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.answer",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        sdp: "v=0\r\no=- 2 2 IN IP4 127.0.0.1\r\n",
      }),
    );

    expect(t2.sent.at(-1)).toMatchObject({ type: "webrtc.answer", fromUserId: "u1" });

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.ice",
        targetType: "room",
        targetId: "room-1",
        toUserId: "u3",
        candidate: "candidate:1 1 UDP 123 127.0.0.1 9999 typ host",
        sdpMid: "0",
        sdpMLineIndex: 0,
      }),
    );

    expect(t3.sent.at(-1)).toMatchObject({
      type: "webrtc.ice",
      targetType: "room",
      targetId: "room-1",
      sdpMid: "0",
      sdpMLineIndex: 0,
    });

    // 3. Denied missing/ended Spark and unauthorized Room signals
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "spark",
        targetId: "missing-spark",
        toUserId: "u2",
        sdp: "v=0",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "SPARK_NOT_FOUND" });

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "spark",
        targetId: "spark-ended",
        toUserId: "u2",
        sdp: "v=0",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "SPARK_NOT_ACTIVE" });

    await hub.handleInboundMessage(
      rOut.connectionId,
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1",
        kind: "mute",
      }),
    );

    expect(tOutsider.sent.at(-1)).toMatchObject({ type: "error", code: "NOT_ROOM_PARTICIPANT" });

    // 4. Targeted room.signal & block enforcement on direct + broadcast room signals
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1",
        kind: "hand_raise",
        toUserId: "u2",
      }),
    );

    expect(t2.sent.at(-1)).toMatchObject({ type: "room.signal", kind: "hand_raise" });

    await blocks.block({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: "2026-06-01T10:02:00.000Z",
    });

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "webrtc.answer",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        sdp: "v=0",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "SIGNAL_BLOCKED" });

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1",
        kind: "speaking",
        toUserId: "u2",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "SIGNAL_BLOCKED" });

    const t2CountBeforeBroadcast = t2.sent.length;
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1",
        kind: "camera_off",
      }),
    );

    expect(t2.sent.length).toBe(t2CountBeforeBroadcast);
    expect(t3.sent.at(-1)).toMatchObject({ type: "room.signal", kind: "camera_off" });

    // 5. Socket send failures are caught gracefully
    t3.failOnSend = true;
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1",
        kind: "mute",
      }),
    );
  });
});
