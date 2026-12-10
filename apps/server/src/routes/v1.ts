import { Hono } from "hono";
import { createAuthMiddleware, type TokenVerifier } from "../middleware/auth.js";
import type { AuthService } from "../services/auth-service.js";
import type { CallService } from "../services/call-service.js";
import type { ChatService } from "../services/chat-service.js";
import type { ProfileService } from "../services/profile-service.js";
import type { RoomService } from "../services/room-service.js";
import type { SocialService } from "../services/social-service.js";
import type { SparkService } from "../services/spark-service.js";
import { createAuthRoutes } from "./auth.js";
import { createCallsRoutes } from "./calls.js";
import { createChatRoutes } from "./chat.js";
import { createFriendsRoutes } from "./friends.js";
import { createProfileRoutes } from "./profile.js";
import { createReportsRoutes } from "./reports.js";
import { createRoomsRoutes } from "./rooms.js";
import { createSparkRoutes } from "./spark.js";

export interface V1RouterDependencies {
  readonly tokenVerifier: TokenVerifier | null;
  readonly authService: AuthService;
  readonly profileService: ProfileService;
  readonly sparkService: SparkService;
  readonly socialService: SocialService;
  readonly chatService: ChatService;
  readonly roomService: RoomService;
  readonly callService: CallService;
}

/**
 * Creates the `/api/v1` router.
 */
export function createV1Router(deps: V1RouterDependencies): Hono {
  const v1 = new Hono();
  const authMiddleware = createAuthMiddleware(deps.tokenVerifier);

  v1.get("/status", (c) => {
    return c.json({
      version: "v1",
      status: "ok",
    });
  });

  v1.route("/auth", createAuthRoutes(deps.authService, authMiddleware));
  v1.route("/profile", createProfileRoutes(deps.profileService, authMiddleware));
  v1.route("/spark", createSparkRoutes(deps.sparkService, authMiddleware));
  v1.route("/friends", createFriendsRoutes(deps.socialService, authMiddleware));
  v1.route("/reports", createReportsRoutes(deps.socialService, authMiddleware));
  v1.route("/chat", createChatRoutes(deps.chatService, authMiddleware));
  v1.route("/rooms", createRoomsRoutes(deps.roomService, authMiddleware));
  v1.route("/calls", createCallsRoutes(deps.callService, authMiddleware));

  return v1;
}
