import { createAdaptorServer, type ServerType } from "@hono/node-server";
import { createRealtimeServerApp } from "./app.js";
import type { EnvSource } from "./lib/env.js";
import { createNodeWebSocketServer } from "./realtime/node-websocket.js";

export function createNodeServer(envSource: EnvSource = process.env): ServerType {
  const { app } = createRealtimeServerApp({ envSource });

  return createAdaptorServer({
    fetch: app.fetch,
    websocket: { server: createNodeWebSocketServer() },
  });
}
