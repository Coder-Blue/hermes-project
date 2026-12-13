import { type AppMiddleware, type AppRouter, appFactory } from "../context/app-context.js";
import { createRateLimitMiddleware } from "../middleware/rate-limit.js";
import type { V1RouterServices } from "../types/http.js";
import type { RateLimitPolicy, RateLimiter } from "../types/runtime.js";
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

export const V1_RATE_LIMITS = {
  auth: { scope: "auth", maxRequests: 30, windowSeconds: 60 },
  sparkQueueJoin: { scope: "spark.queue.join", maxRequests: 20, windowSeconds: 60 },
  sparkDecision: { scope: "spark.decision", maxRequests: 20, windowSeconds: 60 },
  chatMessageSend: { scope: "chat.message.send", maxRequests: 30, windowSeconds: 60 },
  reportCreate: { scope: "social.report.create", maxRequests: 10, windowSeconds: 300 },
  callInvite: { scope: "calls.invite", maxRequests: 15, windowSeconds: 60 },
} as const satisfies Record<string, RateLimitPolicy>;

export function createV1Router(
  authMiddleware: AppMiddleware,
  services: V1RouterServices,
  rateLimiter?: RateLimiter,
): AppRouter {
  const v1 = appFactory.createApp();

  v1.get("/status", (c) => {
    return c.json({ version: "v1", status: "ok" });
  });

  const api = createProtectedRouter(authMiddleware);

  if (rateLimiter !== undefined) {
    api.use("/auth/*", createRateLimitMiddleware(rateLimiter, V1_RATE_LIMITS.auth));
    api.post("/spark/queue", createRateLimitMiddleware(rateLimiter, V1_RATE_LIMITS.sparkQueueJoin));
    api.post(
      "/spark/sessions/:sessionId/decision",
      createRateLimitMiddleware(rateLimiter, V1_RATE_LIMITS.sparkDecision),
    );
    api.post(
      "/conversations/:conversationId/messages",
      createRateLimitMiddleware(rateLimiter, V1_RATE_LIMITS.chatMessageSend),
    );
    api.post("/reports", createRateLimitMiddleware(rateLimiter, V1_RATE_LIMITS.reportCreate));
    api.post("/calls", createRateLimitMiddleware(rateLimiter, V1_RATE_LIMITS.callInvite));
  }

  api.route("/auth", createAuthRoutes(services.auth));
  api.route("/profile", createProfileRoutes(services.profile));
  api.route("/spark", createSparkRoutes(services.spark));
  api.route("/friends", createFriendsRoutes(services.social));
  api.route("/reports", createReportRoutes(services.social));
  api.route("/conversations", createChatRoutes(services.chat));
  api.route("/rooms", createRoomRoutes(services.rooms));
  api.route("/calls", createCallRoutes(services.calls));

  v1.route("/", api);

  return v1;
}
