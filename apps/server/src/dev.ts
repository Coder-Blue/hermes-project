import { serve } from "@hono/node-server";

import { createRealtimeServerApp } from "./app.js";
import { loadServerEnv } from "./lib/env.js";
import { logger } from "./lib/logger.js";
import { createNodeWebSocketServer } from "./realtime/node-websocket.js";

const env = loadServerEnv(process.env);

const { app, realtimeHub, callService, realtimeRelay } = createRealtimeServerApp({
  envSource: process.env,
});

realtimeHub.startSweepTimer();

callService.startSweepTimer();

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
    websocket: { server: createNodeWebSocketServer() },
  },
  (info) => {
    logger.info("server.listening", { port: info.port, environment: env.nodeEnv });
  },
);

function shutdown(): void {
  realtimeHub.stopSweepTimer();
  callService.stopSweepTimer();
  void realtimeRelay?.close();

  // A registered signal handler replaces Node's default exit, so the process
  // must close the listener and exit explicitly.
  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(1);
  }, 5_000).unref();
}

process.once("SIGINT", shutdown);

process.once("SIGTERM", shutdown);

export { server };
