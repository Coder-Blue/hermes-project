import { randomUUID } from "node:crypto";
import { createNodeWebSocket } from "@hono/node-ws";
import { type AppMiddleware, type AppRouter, appFactory } from "./context/app-context.js";
import { systemClock } from "./lib/clock.js";
import { loadServerEnv } from "./lib/env.js";
import { createIdempotencyStore } from "./lib/idempotency.js";
import { createAuthMiddleware, createDevTokenVerifier } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { createRealtimeHub } from "./realtime/hub.js";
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
import { createRealtimeRoutes } from "./routes/realtime.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createChatService } from "./services/chat-service.js";
import { createProfileService } from "./services/profile-service.js";
import { createRoomService } from "./services/room-service.js";
import { createSocialService } from "./services/social-service.js";
import { createSparkService } from "./services/spark-service.js";
import type { DomainEvent } from "./types/domain.js";
import type { AppDependencies, RealtimeServerRuntime } from "./types/http.js";

export type { AppDependencies, RealtimeServerRuntime };

export function createRealtimeServerApp(deps: AppDependencies = {}): RealtimeServerRuntime {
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

  const realtimeHub =
    deps.realtimeHub ??
    createRealtimeHub({
      users: userRepository,
      queue: queueRepository,
      sparks: sparkRepository,
      rooms: roomRepository,
      friendships: friendshipRepository,
      blocks: blockRepository,
      clock,
      idGenerator,
      presenceLeaseMs: deps.presenceLeaseMs,
      idleTimeoutMs: deps.idleTimeoutMs,
    });

  async function publishDomainEvent(event: DomainEvent): Promise<void> {
    await realtimeHub.publishDomainEvent(event);

    if (deps.onEvent !== undefined) {
      await deps.onEvent(event);
    }
  }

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
    onEvent: publishDomainEvent,
  });

  const roomService = createRoomService({
    users: userRepository,
    profiles: profileRepository,
    blocks: blockRepository,
    rooms: roomRepository,
    clock,
    idGenerator,
    onEvent: publishDomainEvent,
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
    resolvePresences(userIds) {
      return realtimeHub.getUsersPresence(userIds);
    },
    onEvent: publishDomainEvent,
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
    onEvent: publishDomainEvent,
  });

  const authMiddleware: AppMiddleware = createAuthMiddleware(tokenVerifier);

  const app = appFactory.createApp();
  const nodeWebSocket = createNodeWebSocket({ app });

  app.use("*", requestIdMiddleware);
  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  app.get("/", (c) => c.text("Hermes server"));

  app.get("/health", (c) => {
    return c.json({ status: "ok", service: "hermes-server" });
  });

  app.route(
    "/api/v1/realtime",
    createRealtimeRoutes({
      hub: realtimeHub,
      tokenVerifier,
      upgradeWebSocket: nodeWebSocket.upgradeWebSocket,
    }),
  );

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

  return {
    app,
    injectWebSocket: nodeWebSocket.injectWebSocket,
    realtimeHub,
  };
}

export function createApp(deps: AppDependencies = {}): AppRouter {
  return createRealtimeServerApp(deps).app;
}
