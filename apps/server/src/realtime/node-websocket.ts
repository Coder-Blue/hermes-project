import type { WebSocketServerLike } from "@hono/node-server";
import { WebSocketServer } from "ws";

export function createNodeWebSocketServer(): WebSocketServerLike {
  // SAFETY: `ws` types `options.noServer` as `boolean | undefined`, which
  // `exactOptionalPropertyTypes` rejects against the adapter's `boolean`; the
  // server is always constructed with `noServer: true`, and the adapter only
  // reads that flag.
  return new WebSocketServer({ noServer: true }) as WebSocketServerLike;
}
