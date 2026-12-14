import { type ServerType, serve } from "@hono/node-server";
import * as v from "valibot";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createRealtimeServerApp } from "../../src/app.js";
import { createNodeWebSocketServer } from "../../src/realtime/node-websocket.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { UserRecord } from "../../src/types/domain.js";
import type { RealtimeHub } from "../../src/types/realtime.js";
import { authHeaders } from "../support/helpers.js";

const WsEnvelopeSchema = v.looseObject({
  v: v.number(),
  type: v.string(),
});

const SparkMatchedResponseSchema = v.looseObject({
  status: v.literal("matched"),
  session: v.looseObject({
    id: v.string(),
  }),
});

type WsEnvelope = v.InferOutput<typeof WsEnvelopeSchema>;

type ActiveServerHandle = {
  server: ServerType;
  port: number;
  sockets: WebSocket[];
  stopSweepTimer: () => void;
};

function makeVerifiedUser(id: string): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: `User ${id}`,
    birthDate: "1996-08-20",
    isSuspended: false,
    createdAt: "2026-06-01T08:00:00.000Z",
    updatedAt: "2026-06-01T08:00:00.000Z",
  };
}

function rawDataToString(data: WebSocket.RawData): string {
  if (Buffer.isBuffer(data)) {
    return data.toString("utf8");
  }

  if (Array.isArray(data)) {
    return Buffer.concat(data).toString("utf8");
  }

  return Buffer.from(data).toString("utf8");
}

function createJsonQueue(socket: WebSocket) {
  const buffered: WsEnvelope[] = [];
  const waiters: Array<(frame: WsEnvelope) => void> = [];

  socket.on("message", (data) => {
    const parsed = v.parse(WsEnvelopeSchema, JSON.parse(rawDataToString(data)));
    const nextWaiter = waiters.shift();

    if (nextWaiter !== undefined) {
      nextWaiter(parsed);

      return;
    }

    buffered.push(parsed);
  });

  return {
    nextFrame(): Promise<WsEnvelope> {
      const existing = buffered.shift();

      if (existing !== undefined) {
        return Promise.resolve(existing);
      }

      return new Promise((resolve) => {
        waiters.push(resolve);
      });
    },
  };
}

function openAuthenticatedWs(
  handle: ActiveServerHandle,
  url: string,
  headers?: Record<string, string>,
): Promise<{
  socket: WebSocket;
  queue: ReturnType<typeof createJsonQueue>;
  firstFrame: WsEnvelope;
}> {
  return new Promise((resolve, reject) => {
    const socket = headers === undefined ? new WebSocket(url) : new WebSocket(url, { headers });
    handle.sockets.push(socket);
    const queue = createJsonQueue(socket);

    socket.once("error", reject);

    socket.once("open", () => {
      queue.nextFrame().then((firstFrame) => {
        resolve({ socket, queue, firstFrame });
      }, reject);
    });
  });
}

function openSocket(
  handle: ActiveServerHandle,
  url: string,
  headers?: Record<string, string>,
): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const socket = headers === undefined ? new WebSocket(url) : new WebSocket(url, { headers });
    handle.sockets.push(socket);
    socket.once("error", reject);
    socket.once("open", () => resolve(socket));
  });
}

function startRuntimeServer(
  runtime: ReturnType<typeof createRealtimeServerApp>,
): Promise<{ handle: ActiveServerHandle; port: number }> {
  return new Promise((resolve) => {
    const server = serve(
      {
        fetch: runtime.app.fetch,
        port: 0,
        websocket: { server: createNodeWebSocketServer() },
      },
      (info) => {
        const handle: ActiveServerHandle = {
          server,
          port: info.port,
          sockets: [],
          stopSweepTimer: () => runtime.realtimeHub.stopSweepTimer(),
        };

        resolve({ handle, port: info.port });
      },
    );
  });
}

describe("realtime WebSocket and presence routes", () => {
  const handles: ActiveServerHandle[] = [];

  afterEach(async () => {
    while (handles.length > 0) {
      const handle = handles.pop();

      if (handle === undefined) {
        continue;
      }

      handle.stopSweepTimer();

      for (const socket of handle.sockets) {
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.terminate();
        }
      }

      await new Promise<void>((resolve) => {
        handle.server.close(() => {
          resolve();
        });
      });
    }
  });

  it("rejects unauthenticated HTTP requests to /api/v1/realtime/ws", async () => {
    const runtime = createRealtimeServerApp({
      envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true" },
    });

    const response = await runtime.app.request("/api/v1/realtime/ws");

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });

    const invalidQueryRes = await runtime.app.request("/api/v1/realtime/ws?token=unknown-token");

    expect(invalidQueryRes.status).toBe(401);
  });

  it("relays live WebRTC signaling, domain events, and friend presence over real WebSockets", async () => {
    const users = createInMemoryUserRepository([makeVerifiedUser("u1"), makeVerifiedUser("u2")]);
    const friendships = createInMemoryFriendshipRepository();

    await friendships.createIfAbsent({
      id: "u1__u2",
      userLow: "u1",
      userHigh: "u2",
      createdAt: "2026-06-01T09:00:00.000Z",
      removedAt: null,
    });

    const runtime = createRealtimeServerApp({
      envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true" },
      userRepository: users,
      friendshipRepository: friendships,
    });

    const { handle, port } = await startRuntimeServer(runtime);

    handles.push(handle);

    // Connect u1 via Bearer header and u2 via ?token= query parameter
    const client1 = await openAuthenticatedWs(
      handle,
      `ws://127.0.0.1:${port}/api/v1/realtime/ws`,
      authHeaders("dev-u1"),
    );

    expect(client1.firstFrame).toMatchObject({ type: "connected", userId: "u1" });

    const client2 = await openAuthenticatedWs(
      handle,
      `ws://127.0.0.1:${port}/api/v1/realtime/ws?token=dev-u2`,
    );

    expect(client2.firstFrame).toMatchObject({ type: "connected", userId: "u2" });

    // u1 receives live presence.updated when u2 comes online
    const presenceEvent = await client1.queue.nextFrame();

    expect(presenceEvent).toMatchObject({
      type: "presence.updated",
      userId: "u2",
      online: true,
    });

    // REST /api/v1/friends/presence reflects u2 online
    const presenceRes = await runtime.app.request("/api/v1/friends/presence", {
      headers: authHeaders("dev-u1"),
    });

    expect(presenceRes.status).toBe(200);
    expect(await presenceRes.json()).toMatchObject({
      presences: [{ userId: "u2", online: true }],
    });

    // Ping/pong and invalid JSON / invalid frame error handling over WebSocket
    client1.socket.send(JSON.stringify({ v: 1, type: "ping" }));
    const pongFrame = await client1.queue.nextFrame();

    expect(pongFrame).toMatchObject({ type: "pong" });

    client1.socket.send("not-json");
    const invalidJsonFrame = await client1.queue.nextFrame();

    expect(invalidJsonFrame).toMatchObject({ type: "error", code: "INVALID_JSON" });

    client1.socket.send(JSON.stringify({ v: 99, type: "ping" }));
    const invalidSchemaFrame = await client1.queue.nextFrame();

    expect(invalidSchemaFrame).toMatchObject({ type: "error", code: "INVALID_FRAME" });

    // Match u1 and u2 via REST Spark queue, then relay WebRTC offer over WebSocket
    await runtime.app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-u1"), "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const matchRes = await runtime.app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-u2"), "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const matchBody = v.parse(SparkMatchedResponseSchema, await matchRes.json());
    const sparkId = matchBody.session.id;

    client1.socket.send(
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "spark",
        targetId: sparkId,
        toUserId: "u2",
        sdp: "v=0\r\no=- 111 2 IN IP4 127.0.0.1\r\n",
      }),
    );

    const forwardedOffer = await client2.queue.nextFrame();

    expect(forwardedOffer).toMatchObject({
      type: "webrtc.offer",
      fromUserId: "u1",
      targetType: "spark",
      targetId: sparkId,
    });

    // Domain events published by the hub are delivered to connected recipients
    await runtime.realtimeHub.publishDomainEvent({
      type: "chat.message.sent",
      conversationId: "conv-1",
      message: {
        id: "msg-1",
        conversationId: "conv-1",
        senderId: "u1",
        body: "Chao ban",
        sentAt: "2026-06-01T10:05:00.000Z",
        deliveredAt: null,
        readAt: null,
      },
      recipientId: "u2",
      occurredAt: "2026-06-01T10:05:00.000Z",
    });

    const domainFrame = await client2.queue.nextFrame();

    expect(domainFrame).toMatchObject({
      type: "domain.event",
      event: {
        type: "chat.message.sent",
        conversationId: "conv-1",
        recipientId: "u2",
      },
    });

    // Disconnect u2 and verify presence flips back to offline
    const closedPromise = new Promise<void>((resolve) => {
      client2.socket.once("close", () => resolve());
    });

    client2.socket.close();
    await closedPromise;

    const offlineNotice = await client1.queue.nextFrame();

    expect(offlineNotice).toMatchObject({
      type: "presence.updated",
      userId: "u2",
      online: false,
    });
  });

  it("delivers frames sent while registration is still running", async () => {
    const received: string[] = [];
    const registrationGate = Promise.withResolvers<void>();

    const fakeHub: RealtimeHub = {
      async register() {
        await registrationGate.promise;

        return {
          ok: true,
          connectionId: "conn-gated",
          leaseExpiresAt: "2026-06-01T10:00:30.000Z",
        };
      },
      async handleInboundMessage(connectionId, rawText) {
        received.push(`${connectionId}:${rawText}`);
      },
      async unregister() {},
      async publishDomainEvent() {},
      async sweepIdleConnections() {
        return 0;
      },
      async getUsersPresence() {
        return [];
      },
      activeConnectionCount() {
        return 0;
      },
      attachRelay() {},
      deliverRelayedFrame() {},
      startSweepTimer() {},
      stopSweepTimer() {},
    };

    const runtime = createRealtimeServerApp({
      envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true" },
      realtimeHub: fakeHub,
    });

    const { handle, port } = await startRuntimeServer(runtime);

    handles.push(handle);

    const client = await openSocket(
      handle,
      `ws://127.0.0.1:${port}/api/v1/realtime/ws`,
      authHeaders("dev-u1"),
    );

    client.send(JSON.stringify({ v: 1, type: "ping" }));

    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });

    registrationGate.resolve();

    for (let attempt = 0; attempt < 20 && received.length === 0; attempt += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 25);
      });
    }

    expect(received).toEqual([`conn-gated:${JSON.stringify({ v: 1, type: "ping" })}`]);
  });
});
