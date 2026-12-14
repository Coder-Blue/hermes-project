import { type ServerType, serve } from "@hono/node-server";
import * as v from "valibot";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createRealtimeServerApp } from "../../src/app.js";
import { createNodeWebSocketServer } from "../../src/realtime/node-websocket.js";
import type { RealtimeHub } from "../../src/types/realtime.js";
import { authHeaders } from "../support/helpers.js";

const WsEnvelopeSchema = v.looseObject({
  v: v.number(),
  type: v.string(),
});

type WsEnvelope = v.InferOutput<typeof WsEnvelopeSchema>;

type ActiveServerHandle = {
  server: ServerType;
  port: number;
  sockets: WebSocket[];
  stopSweepTimer: () => void;
};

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

describe("realtime route branch coverage", () => {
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

  it("returns 503 when auth is unconfigured and 401 for non-bearer schemes", async () => {
    const unconfigured = createRealtimeServerApp({
      envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "false" },
      tokenVerifier: null,
    });

    const res503 = await unconfigured.app.request("/api/v1/realtime/ws");

    expect(res503.status).toBe(503);

    const configured = createRealtimeServerApp({
      envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true" },
    });

    const resBasic = await configured.app.request("/api/v1/realtime/ws", {
      headers: { Authorization: "Basic abc123" },
    });

    expect(resBasic.status).toBe(401);
  });

  it("decodes binary frames, reports inbound failures, and tolerates unregister errors", async () => {
    const received: string[] = [];

    const hub: RealtimeHub = {
      async register() {
        return {
          ok: true,
          connectionId: "conn-branch-1",
          leaseExpiresAt: "2026-06-01T10:00:30.000Z",
        };
      },
      async handleInboundMessage(_connectionId, rawText) {
        received.push(rawText);

        if (rawText === "trigger-boom") {
          throw new Error("inbound processing failed");
        }
      },
      async unregister() {
        throw new Error("unregister failed");
      },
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
      realtimeHub: hub,
    });

    const { handle, port } = await startRuntimeServer(runtime);

    handles.push(handle);

    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/api/v1/realtime/ws`, {
      headers: authHeaders("dev-u1"),
    });

    handle.sockets.push(socket);
    const queue = createJsonQueue(socket);

    await new Promise<void>((resolve, reject) => {
      socket.once("error", reject);
      socket.once("open", () => resolve());
    });

    socket.send(Buffer.from("binary-ping", "utf8"));
    socket.send("trigger-boom");

    const errorFrame = await queue.nextFrame();

    expect(errorFrame).toMatchObject({
      type: "error",
      code: "INTERNAL_ERROR",
    });
    expect(received).toEqual(["binary-ping", "trigger-boom"]);

    const closedPromise = new Promise<void>((resolve) => {
      socket.once("close", () => resolve());
    });

    socket.close();
    await closedPromise;
  });

  it("closes socket with 1008 when hub registration throws", async () => {
    const failingHub: RealtimeHub = {
      async register() {
        throw new Error("register boom");
      },
      async handleInboundMessage() {},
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
      realtimeHub: failingHub,
    });

    const { handle, port } = await startRuntimeServer(runtime);

    handles.push(handle);

    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/api/v1/realtime/ws`, {
      headers: authHeaders("dev-u1"),
    });

    handle.sockets.push(socket);

    const closeCode = await new Promise<number>((resolve, reject) => {
      socket.once("error", reject);
      socket.once("close", (code) => resolve(code));
    });

    expect(closeCode).toBe(1008);
  });
});
