import { type AppMiddleware, type AppRouter, appFactory } from "../context/app-context.js";
import type { AuthService } from "../services/auth-service.js";
import type { ProfileService } from "../services/profile-service.js";
import { createAuthRoutes } from "./auth.js";
import { createProfileRoutes } from "./profile.js";
import { createProtectedRouter } from "./protected.js";

export function createV1Router(
  authMiddleware: AppMiddleware,
  authService: AuthService,
  profileService: ProfileService,
): AppRouter {
  const v1 = appFactory.createApp();

  v1.get("/status", (c) => {
    return c.json({ version: "v1", status: "ok" });
  });

  const api = createProtectedRouter(authMiddleware);

  api.route("/auth", createAuthRoutes(authService));
  api.route("/profile", createProfileRoutes(profileService));

  v1.route("/", api);

  return v1;
}
