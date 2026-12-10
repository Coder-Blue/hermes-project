import { serve } from "@hono/node-server";

import { createApp } from "./app.js";
import { loadServerEnv } from "./lib/env.js";
import { logger } from "./lib/logger.js";

const env = loadServerEnv(process.env);
const app = createApp({ envSource: process.env });

const server = serve({ fetch: app.fetch, port: env.port }, (info) => {
  logger.info("server.listening", { port: info.port, environment: env.nodeEnv });
});

export { server };
