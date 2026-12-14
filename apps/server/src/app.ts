import { randomUUID, timingSafeEqual } from "node:crypto";
import { secureHeaders } from "hono/secure-headers";
import { type AppMiddleware, type AppRouter, appFactory } from "./context/app-context.js";
import { systemClock } from "./lib/clock.js";
import { loadServerEnv } from "./lib/env.js";
import { createIdempotencyStore } from "./lib/idempotency.js";
import { logger } from "./lib/logger.js";
import { createInMemoryRateLimiter } from "./lib/rate-limiter.js";
import { loadTurnConfig } from "./lib/turn.js";
import { createAuthMiddleware, createDevTokenVerifier } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { createMetricsRegistry } from "./lib/metrics.js";
import { createMetricsMiddleware } from "./middleware/metrics.js";
import {
  createBodyLimitMiddleware,
  jsonContentTypeMiddleware,
} from "./middleware/request-hardening.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { requestLoggerMiddleware } from "./middleware/request-logger.js";
import { createRealtimeHub } from "./realtime/hub.js";
import { createRedisRealtimeRelay } from "./realtime/redis-relay.js";
import { createDevSfuTokenIssuer } from "./realtime/sfu.js";
import { createLiveKitController } from "./realtime/livekit.js";
import { loadLiveKitConfig } from "./lib/livekit-env.js";
import { createInMemoryBlockRepository } from "./repositories/block-repository.js";
import { createInMemoryCallRepository } from "./repositories/call-repository.js";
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
import { createFirebaseRuntimeFromEnv } from "./repositories/firebase/composition.js";
import { createRealtimeRoutes } from "./routes/realtime.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createCallService } from "./services/call-service.js";
import { createChatService } from "./services/chat-service.js";
import { createProfileService } from "./services/profile-service.js";
import { createRoomService } from "./services/room-service.js";
import { createSocialService } from "./services/social-service.js";
import { createSparkService } from "./services/spark-service.js";
import type { DomainEvent } from "./types/domain.js";
import type { AppDependencies, RealtimeServerRuntime } from "./types/http.js";

export type { AppDependencies, RealtimeServerRuntime };

export function createRealtimeServerApp(deps: AppDependencies = {}): RealtimeServerRuntime {
  const envSource = deps.envSource ?? process.env;
  const env = loadServerEnv(envSource);
  const liveKitConfig = loadLiveKitConfig(envSource);

  const liveKit =
    liveKitConfig !== null && deps.sfuTokenIssuer === undefined
      ? createLiveKitController(liveKitConfig)
      : null;

  const clock = deps.clock ?? systemClock;

  const firebaseRuntime =
    env.persistence === "firestore"
      ? createFirebaseRuntimeFromEnv(envSource, {
          decisionWindowSeconds: env.decisionWindowSeconds,
          clock,
        })
      : null;

  const tokenVerifier =
    deps.tokenVerifier !== undefined
      ? deps.tokenVerifier
      : env.allowDevAuth
        ? createDevTokenVerifier()
        : (firebaseRuntime?.tokenVerifier ?? null);

  const userRepository =
    deps.userRepository ?? firebaseRuntime?.repositories.users ?? createInMemoryUserRepository();

  const profileRepository =
    deps.profileRepository ??
    firebaseRuntime?.repositories.profiles ??
    createInMemoryProfileRepository();

  const queueRepository =
    deps.queueRepository ?? firebaseRuntime?.repositories.queue ?? createInMemoryQueueRepository();

  const sparkRepository =
    deps.sparkRepository ?? firebaseRuntime?.repositories.sparks ?? createInMemorySparkRepository();

  const decisionRepository =
    deps.decisionRepository ??
    firebaseRuntime?.repositories.decisions ??
    createInMemoryDecisionRepository();

  const friendshipRepository =
    deps.friendshipRepository ??
    firebaseRuntime?.repositories.friendships ??
    createInMemoryFriendshipRepository();

  const blockRepository =
    deps.blockRepository ?? firebaseRuntime?.repositories.blocks ?? createInMemoryBlockRepository();

  const conversationRepository =
    deps.conversationRepository ??
    firebaseRuntime?.repositories.conversations ??
    createInMemoryConversationRepository();

  const messageRepository =
    deps.messageRepository ??
    firebaseRuntime?.repositories.messages ??
    createInMemoryMessageRepository();

  const reportRepository =
    deps.reportRepository ??
    firebaseRuntime?.repositories.reports ??
    createInMemoryReportRepository();

  const roomRepository =
    deps.roomRepository ?? firebaseRuntime?.repositories.rooms ?? createInMemoryRoomRepository();

  const callRepository =
    deps.callRepository ?? firebaseRuntime?.repositories.calls ?? createInMemoryCallRepository();

  const idGenerator = deps.idGenerator ?? (() => randomUUID());
  const idempotencyStore = deps.idempotencyStore ?? createIdempotencyStore({ clock });
  const rateLimiter = deps.rateLimiter ?? createInMemoryRateLimiter({ clock });
  const metrics = deps.metrics ?? createMetricsRegistry();
  const turnConfig = loadTurnConfig(envSource);

  const sfuTokenIssuer =
    deps.sfuTokenIssuer !== undefined
      ? deps.sfuTokenIssuer
      : liveKit !== null
        ? liveKit
        : env.allowDevAuth
          ? createDevSfuTokenIssuer({ clock })
          : null;

  const realtimeHub =
    deps.realtimeHub ??
    createRealtimeHub({
      users: userRepository,
      queue: queueRepository,
      sparks: sparkRepository,
      rooms: roomRepository,
      calls: callRepository,
      conversations: conversationRepository,
      friendships: friendshipRepository,
      blocks: blockRepository,
      clock,
      idGenerator,
      presenceLeaseMs: deps.presenceLeaseMs,
      idleTimeoutMs: deps.idleTimeoutMs,
    });

  const realtimeRelay =
    deps.realtimeRelay ??
    (env.redisUrl === null
      ? null
      : createRedisRealtimeRelay(env.redisUrl, (userId, payload) =>
          realtimeHub.deliverRelayedFrame(userId, payload),
        ));

  if (realtimeRelay !== null) {
    realtimeHub.attachRelay(realtimeRelay);
  }

  async function publishDomainEvent(event: DomainEvent): Promise<void> {
    await realtimeHub.publishDomainEvent(event);

    if (liveKit !== null) {
      try {
        await liveKit.handleDomainEvent(event);
      } catch {
        // Media revocation is best-effort; the durable state change must succeed.
        logger.warn("livekit.event.failed", {
          eventType: event.type,
          roomId: "roomId" in event ? event.roomId : undefined,
          code: "LIVEKIT_EVENT_FAILED",
        });
      }
    }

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
    sfuTokenIssuer,
    onEvent: publishDomainEvent,
  });

  const callService = createCallService({
    users: userRepository,
    friendships: friendshipRepository,
    blocks: blockRepository,
    calls: callRepository,
    idempotency: idempotencyStore,
    clock,
    idGenerator,
    ringTimeoutSeconds: deps.callRingTimeoutSeconds ?? env.callRingTimeoutSeconds,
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
    async endCallsBetweenUsers(userA, userB, endedBy, reason) {
      await callService.endActiveBetweenUsers(userA, userB, endedBy, reason);

      if (deps.endCallsBetweenUsers !== undefined) {
        await deps.endCallsBetweenUsers(userA, userB, endedBy, reason);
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

  const bodyLimitMiddleware = createBodyLimitMiddleware({
    maxBodyBytes: deps.maxBodyBytes ?? env.maxBodyBytes,
  });

  const app = appFactory.createApp();

  app.use("*", requestIdMiddleware);
  app.use("*", requestLoggerMiddleware);
  app.use("*", createMetricsMiddleware(metrics));
  app.use("*", secureHeaders());
  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  app.get("/", (c) => c.text("Hermes server"));

  app.get("/health", (c) => {
    return c.json({ status: "ok", service: "hermes-server" });
  });

  if (env.cronSecret !== null) {
    const expected = `Bearer ${env.cronSecret}`;

    app.get("/internal/sweep", async (c) => {
      const provided = c.req.header("Authorization") ?? "";

      if (!safeEqual(provided, expected)) {
        return c.json(
          {
            error: {
              code: "UNAUTHORIZED",
              message: "Không thể xác thực tác vụ định kỳ.",
            },
          },
          401,
        );
      }

      const [connections, calls] = await Promise.all([
        realtimeHub.sweepIdleConnections(),
        callService.sweepExpiredCalls(),
      ]);

      return c.json({ status: "ok", connections, calls });
    });
  }

  app.get("/metrics", (c) => {
    return c.body(metrics.render(), 200, {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
    });
  });

  app.get("/ready", async (c) => {
    const firebaseChecks =
      firebaseRuntime === null
        ? {}
        : await firebaseRuntime.readinessProbe().catch(() => ({ firebase: false }));

    const customChecks =
      deps.readinessProbe === undefined
        ? {}
        : await deps.readinessProbe().catch(() => ({ readinessProbe: false }));

    const checks = {
      ...firebaseChecks,
      ...customChecks,
      authVerifier: tokenVerifier !== null,
    };

    const allReady = Object.values(checks).every(Boolean);

    return c.json(
      {
        status: allReady ? "ready" : "not_ready",
        service: "hermes-server",
        checks,
      },
      allReady ? 200 : 503,
    );
  });

  app.use("/api/v1/*", bodyLimitMiddleware);
  app.use("/api/v1/*", jsonContentTypeMiddleware);

  app.route(
    "/api/v1/realtime",
    createRealtimeRoutes({
      hub: realtimeHub,
      tokenVerifier,
      authMiddleware,
      turnConfig,
      clock,
    }),
  );

  app.route(
    "/api/v1",
    createV1Router(
      authMiddleware,
      {
        auth: authService,
        profile: profileService,
        spark: sparkService,
        social: socialService,
        chat: chatService,
        rooms: roomService,
        calls: callService,
      },
      rateLimiter,
    ),
  );

  return {
    app,
    realtimeHub,
    callService,
    realtimeRelay,
  };
}

function safeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);

  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

export function createApp(deps: AppDependencies = {}): AppRouter {
  return createRealtimeServerApp(deps).app;
}
