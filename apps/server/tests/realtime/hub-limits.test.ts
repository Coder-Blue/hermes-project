import { describe, expect, it } from "vitest";
import { createRealtimeHub } from "../../src/realtime/hub.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryQueueRepository } from "../../src/repositories/queue-repository.js";
import { createInMemoryRoomRepository } from "../../src/repositories/room-repository.js";
import { createInMemorySparkRepository } from "../../src/repositories/spark-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { FriendshipRepository, QueueRepository } from "../../src/types/repositories.js";
import { createMockTransport, makeUser } from "./hub-fixtures.js";

describe("realtime hub limits and presence writes", () => {
  it("caps concurrent sockets per user and refuses the overflow", async () => {
    const users = createInMemoryUserRepository([makeUser("u1")]);
    let seq = 0;

    const hub = createRealtimeHub({
      users,
      queue: createInMemoryQueueRepository(),
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships: createInMemoryFriendshipRepository(),
      blocks: createInMemoryBlockRepository(),
      clock: () => new Date("2026-06-01T10:00:00.000Z"),
      idGenerator: () => `conn-${++seq}`,
    });

    for (let index = 0; index < 5; index += 1) {
      const result = await hub.register({ userId: "u1", transport: createMockTransport() });

      expect(result.ok).toBe(true);
    }

    const overflow = createMockTransport();
    const rejected = await hub.register({ userId: "u1", transport: overflow });

    expect(rejected).toEqual({ ok: false, reason: "TOO_MANY_CONNECTIONS" });
    expect(overflow.closedWith?.code).toBe(1008);
    expect(overflow.sent.at(0)).toMatchObject({
      type: "error",
      code: "TOO_MANY_CONNECTIONS",
    });
    expect(hub.activeConnectionCount()).toBe(5);
  });

  it("renews the in-memory lease on every frame but throttles presence writes", async () => {
    let nowMs = Date.parse("2026-06-01T10:00:00.000Z");
    let seq = 0;

    const users = createInMemoryUserRepository([makeUser("u1")]);
    const baseQueue = createInMemoryQueueRepository();
    let presenceWrites = 0;

    const queue: QueueRepository = {
      ...baseQueue,
      async setPresence(presence) {
        presenceWrites += 1;
        await baseQueue.setPresence(presence);
      },
    };

    const hub = createRealtimeHub({
      users,
      queue,
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships: createInMemoryFriendshipRepository(),
      blocks: createInMemoryBlockRepository(),
      clock: () => new Date(nowMs),
      idGenerator: () => `conn-${++seq}`,
      presenceLeaseMs: 20_000,
      idleTimeoutMs: 30_000,
    });

    const transport = createMockTransport();
    const registered = await hub.register({ userId: "u1", transport });

    expect(registered.ok).toBe(true);
    expect(presenceWrites).toBe(1);

    if (!registered.ok) {
      return;
    }

    for (let index = 0; index < 4; index += 1) {
      nowMs += 1_000;
      await hub.handleInboundMessage(
        registered.connectionId,
        JSON.stringify({
          v: 1,
          type: "webrtc.ice",
          targetType: "spark",
          targetId: "spark-1",
          toUserId: "u2",
          candidate: "candidate:1 1 UDP 1 127.0.0.1 5000 typ host",
        }),
      );
    }

    expect(presenceWrites).toBe(1);

    nowMs += 1_000;
    await hub.handleInboundMessage(
      registered.connectionId,
      JSON.stringify({ v: 1, type: "presence.heartbeat" }),
    );

    expect(presenceWrites).toBe(2);

    nowMs += 15_000;
    const swept = await hub.sweepIdleConnections();

    expect(swept).toBe(0);
    expect(hub.activeConnectionCount()).toBe(1);
  });

  it("keeps a connection registered when friend presence notification fails", async () => {
    const users = createInMemoryUserRepository([makeUser("u1"), makeUser("u2")]);
    const friendships = createInMemoryFriendshipRepository();

    await friendships.createIfAbsent({
      id: "u1__u2",
      userLow: "u1",
      userHigh: "u2",
      createdAt: "2026-06-01T09:30:00.000Z",
      removedAt: null,
    });

    const failingFriendships: FriendshipRepository = {
      ...friendships,
      async listByUserId() {
        throw new Error("friendship store unavailable");
      },
    };

    const hub = createRealtimeHub({
      users,
      queue: createInMemoryQueueRepository(),
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships: failingFriendships,
      blocks: createInMemoryBlockRepository(),
      clock: () => new Date("2026-06-01T10:00:00.000Z"),
      idGenerator: () => "conn-notify",
    });

    const registered = await hub.register({ userId: "u1", transport: createMockTransport() });

    expect(registered).toEqual({
      ok: true,
      connectionId: "conn-notify",
      leaseExpiresAt: "2026-06-01T10:00:30.000Z",
    });
    expect(hub.activeConnectionCount()).toBe(1);
  });

  it("still cleans up a connection when the offline presence write fails", async () => {
    const users = createInMemoryUserRepository([makeUser("u1")]);
    const baseQueue = createInMemoryQueueRepository();
    let failWrites = false;

    const queue: QueueRepository = {
      ...baseQueue,
      async setPresence(presence) {
        if (failWrites && !presence.online) {
          throw new Error("presence store unavailable");
        }

        await baseQueue.setPresence(presence);
      },
    };

    const hub = createRealtimeHub({
      users,
      queue,
      sparks: createInMemorySparkRepository(),
      rooms: createInMemoryRoomRepository(),
      friendships: createInMemoryFriendshipRepository(),
      blocks: createInMemoryBlockRepository(),
      clock: () => new Date("2026-06-01T10:00:00.000Z"),
      idGenerator: () => "conn-offline",
    });

    const registered = await hub.register({ userId: "u1", transport: createMockTransport() });

    expect(registered.ok).toBe(true);

    if (!registered.ok) {
      return;
    }

    failWrites = true;

    await expect(hub.unregister(registered.connectionId)).resolves.toBeUndefined();
    expect(hub.activeConnectionCount()).toBe(0);
  });
});
