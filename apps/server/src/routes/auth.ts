import { Hono } from "hono";
import type { AppEnv } from "../lib/app-env.js";

export function createAuthRoutes(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  router.get("/session", (c) => {
    const principal = c.get("auth");

    return c.json({
      user: {
        id: principal.uid,
        email: principal.email,
        phoneNumber: principal.phoneNumber,
        signInProvider: principal.signInProvider,
      },
    });
  });

  return router;
}
