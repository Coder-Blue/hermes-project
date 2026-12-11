import { type AppMiddleware, type AppRouter, appFactory } from "../context/app-context.js";
import type { AuthService } from "../services/auth-service.js";
import type { ProfileService } from "../services/profile-service.js";
import type { SocialService } from "../services/social-service.js";
import type { SparkService } from "../services/spark-service.js";
import { createAuthRoutes } from "./auth.js";
import { createFriendsRoutes } from "./friends.js";
import { createProfileRoutes } from "./profile.js";
import { createProtectedRouter } from "./protected.js";
import { createReportRoutes } from "./reports.js";
import { createSparkRoutes } from "./spark.js";

export type V1RouterServices = {
  auth: AuthService;
  profile: ProfileService;
  spark: SparkService;
  social: SocialService;
};

export function createV1Router(
  authMiddleware: AppMiddleware,
  services: V1RouterServices,
): AppRouter {
  const v1 = appFactory.createApp();

  v1.get("/status", (c) => {
    return c.json({ version: "v1", status: "ok" });
  });

  const api = createProtectedRouter(authMiddleware);

  api.route("/auth", createAuthRoutes(services.auth));
  api.route("/profile", createProfileRoutes(services.profile));
  api.route("/spark", createSparkRoutes(services.spark));
  api.route("/friends", createFriendsRoutes(services.social));
  api.route("/reports", createReportRoutes(services.social));

  v1.route("/", api);

  return v1;
}
