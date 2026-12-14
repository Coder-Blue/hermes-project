import { serve } from "@hono/node-server";
import { createRealtimeServerApp } from "./app.js";
import { loadServerEnv } from "./lib/env.js";
import { createNodeWebSocketServer } from "./realtime/node-websocket.js";

const env = loadServerEnv(process.env);
const { app } = createRealtimeServerApp({ envSource: process.env });

const server = serve({
  fetch: app.fetch,
  port: env.port,
  websocket: { server: createNodeWebSocketServer() },
});

export default server;
