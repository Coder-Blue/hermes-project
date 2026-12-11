import { Hono } from "hono";
import type { AppEnv, AppMiddleware } from "../lib/app-env.js";
import type { AuthService } from "../services/auth-service.js";
import type { ProfileService } from "../services/profile-service.js";
import { createAuthRoutes } from "./auth.js";
import { createProfileRoutes } from "./profile.js";
import { createProtectedRouter } from "./protected.js";

export function createV1Router(
  authMiddleware: AppMiddleware,
  authService: AuthService,
  profileService: ProfileService,
): Hono<AppEnv> {
  const v1 = new Hono<AppEnv>();

  v1.get("/status", (c) => {
    return c.json({ version: "v1", status: "ok" });
  });

  const api = createProtectedRouter(authMiddleware);

  api.route("/auth", createAuthRoutes(authService));
  api.route("/profile", createProfileRoutes(profileService));

  v1.route("/", api);

  return v1;
}
