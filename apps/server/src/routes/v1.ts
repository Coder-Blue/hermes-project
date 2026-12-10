import { Hono } from "hono";
import type { AppEnv, AppMiddleware } from "../lib/app-env.js";
import { createAuthRoutes } from "./auth.js";
import { createProtectedRouter } from "./protected.js";

export function createV1Router(authMiddleware: AppMiddleware): Hono<AppEnv> {
  const v1 = new Hono<AppEnv>();

  v1.get("/status", (c) => {
    return c.json({ version: "v1", status: "ok" });
  });

  const api = createProtectedRouter(authMiddleware);

  api.route("/auth", createAuthRoutes());

  v1.route("/", api);

  return v1;
}
