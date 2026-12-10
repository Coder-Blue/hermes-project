import { serve } from "@hono/node-server";

import app, { injectWebSocket } from "./index.js";

const port = Number(process.env.PORT ?? 3000);

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Hermes server listening on http://localhost:${info.port}`);
});

injectWebSocket(server);
