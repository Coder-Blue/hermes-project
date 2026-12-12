import { randomUUID } from "node:crypto";
import { type AppMiddleware, type AppRouter, appFactory } from "./context/app-context.js";
import { systemClock } from "./lib/clock.js";
import { loadServerEnv } from "./lib/env.js";
import { createIdempotencyStore } from "./lib/idempotency.js";
import { createAuthMiddleware, createDevTokenVerifier } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { createInMemoryBlockRepository } from "./repositories/block-repository.js";
import { createInMemoryConversationRepository } from "./repositories/conversation-repository.js";
import { createInMemoryDecisionRepository } from "./repositories/decision-repository.js";
import { createInMemoryFriendshipRepository } from "./repositories/friendship-repository.js";
import { createInMemoryMessageRepository } from "./repositories/message-repository.js";
import { createInMemoryProfileRepository } from "./repositories/profile-repository.js";
import { createInMemoryQueueRepository } from "./repositories/queue-repository.js";
import { createInMemoryReportRepository } from "./repositories/report-repository.js";
import { createInMemoryRoomRepository } from "./repositories/room-repository.js";
import { createInMemorySparkRepository } from "./repositories/spark-repository.js";
import { createInMemoryUserRepository } from "./repositories/user-repository.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createChatService } from "./services/chat-service.js";
import { createProfileService } from "./services/profile-service.js";
import { createRoomService } from "./services/room-service.js";
import { createSocialService } from "./services/social-service.js";
import { createSparkService } from "./services/spark-service.js";
import type { AppDependencies } from "./types/http.js";

export type { AppDependencies };

export function createApp(deps: AppDependencies = {}): AppRouter {
  const env = loadServerEnv(deps.envSource ?? process.env);

  const tokenVerifier =
    deps.tokenVerifier !== undefined
      ? deps.tokenVerifier
      : env.allowDevAuth
        ? createDevTokenVerifier()
        : null;

  const userRepository = deps.userRepository ?? createInMemoryUserRepository();
  const profileRepository = deps.profileRepository ?? createInMemoryProfileRepository();
  const queueRepository = deps.queueRepository ?? createInMemoryQueueRepository();
  const sparkRepository = deps.sparkRepository ?? createInMemorySparkRepository();
  const decisionRepository = deps.decisionRepository ?? createInMemoryDecisionRepository();
  const friendshipRepository = deps.friendshipRepository ?? createInMemoryFriendshipRepository();
  const blockRepository = deps.blockRepository ?? createInMemoryBlockRepository();

  const conversationRepository =
    deps.conversationRepository ?? createInMemoryConversationRepository();

  const messageRepository = deps.messageRepository ?? createInMemoryMessageRepository();
  const reportRepository = deps.reportRepository ?? createInMemoryReportRepository();
  const roomRepository = deps.roomRepository ?? createInMemoryRoomRepository();
  const clock = deps.clock ?? systemClock;
  const idGenerator = deps.idGenerator ?? (() => randomUUID());
  const idempotencyStore = deps.idempotencyStore ?? createIdempotencyStore({ clock });

  const authService = createAuthService({ users: userRepository, clock });

  const profileService = createProfileService({
    users: userRepository,
    profiles: profileRepository,
    clock,
  });

  const sparkService = createSparkService({
    users: userRepository,
    profiles: profileRepository,
    queue: queueRepository,
    sparks: sparkRepository,
    decisions: decisionRepository,
    friendships: friendshipRepository,
    conversations: conversationRepository,
    blocks: blockRepository,
    idempotency: idempotencyStore,
    clock,
    idGenerator,
    decisionWindowSeconds: env.decisionWindowSeconds,
    isBlocked: deps.isBlocked,
    onEvent: deps.onEvent,
  });

  const roomService = createRoomService({
    users: userRepository,
    profiles: profileRepository,
    blocks: blockRepository,
    rooms: roomRepository,
    clock,
    idGenerator,
    onEvent: deps.onEvent,
  });

  const socialService = createSocialService({
    users: userRepository,
    profiles: profileRepository,
    sparks: sparkRepository,
    friendships: friendshipRepository,
    blocks: blockRepository,
    reports: reportRepository,
    idempotency: idempotencyStore,
    clock,
    idGenerator,
    async evictFromRooms(userA, userB) {
      await roomService.evictBlockedPair(userA, userB);

      if (deps.evictFromRooms !== undefined) {
        await deps.evictFromRooms(userA, userB);
      }
    },
    onEvent: deps.onEvent,
  });

  const chatService = createChatService({
    users: userRepository,
    profiles: profileRepository,
    friendships: friendshipRepository,
    blocks: blockRepository,
    conversations: conversationRepository,
    messages: messageRepository,
    idempotency: idempotencyStore,
    clock,
    idGenerator,
    onEvent: deps.onEvent,
  });

  const authMiddleware: AppMiddleware = createAuthMiddleware(tokenVerifier);

  const app = appFactory.createApp();

  app.use("*", requestIdMiddleware);
  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  app.get("/", (c) => c.text("Hermes server"));

  app.get("/health", (c) => {
    return c.json({ status: "ok", service: "hermes-server" });
  });

  app.route(
    "/api/v1",
    createV1Router(authMiddleware, {
      auth: authService,
      profile: profileService,
      spark: sparkService,
      social: socialService,
      chat: chatService,
      rooms: roomService,
    }),
  );

  return app;
}
