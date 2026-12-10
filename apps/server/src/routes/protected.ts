import { Hono } from "hono";
import type { AppEnv, AppMiddleware } from "../lib/app-env.js";

export function createProtectedRouter(authMiddleware: AppMiddleware): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.use("*", authMiddleware);

  return router;
}
