import { type AppMiddleware, type AppRouter, appFactory } from "../context/app-context.js";
import type { V1RouterServices } from "../types/http.js";
import { createAuthRoutes } from "./auth.js";
import { createCallRoutes } from "./calls.js";
import { createChatRoutes } from "./chat.js";
import { createFriendsRoutes } from "./friends.js";
import { createProfileRoutes } from "./profile.js";
import { createProtectedRouter } from "./protected.js";
import { createReportRoutes } from "./reports.js";
import { createRoomRoutes } from "./rooms.js";
import { createSparkRoutes } from "./spark.js";

export type { V1RouterServices };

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
  api.route("/conversations", createChatRoutes(services.chat));
  api.route("/rooms", createRoomRoutes(services.rooms));

  if (services.calls !== undefined) {
    api.route("/calls", createCallRoutes(services.calls));
  }

  v1.route("/", api);

  return v1;
}
