import { serve } from "@hono/node-server";

import { createRealtimeServerApp } from "./app.js";
import { loadServerEnv } from "./lib/env.js";
import { logger } from "./lib/logger.js";

const env = loadServerEnv(process.env);
const { app, injectWebSocket, realtimeHub } = createRealtimeServerApp({ envSource: process.env });

realtimeHub.startSweepTimer();

const server = serve({ fetch: app.fetch, port: env.port }, (info) => {
  logger.info("server.listening", { port: info.port, environment: env.nodeEnv });
});

injectWebSocket(server);

function shutdown(): void {
  realtimeHub.stopSweepTimer();
}

process.once("SIGINT", shutdown);

process.once("SIGTERM", shutdown);

export { server };
