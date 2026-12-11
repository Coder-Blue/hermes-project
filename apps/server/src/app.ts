import { randomUUID } from "node:crypto";
import { type AppMiddleware, type AppRouter, appFactory } from "./context/app-context.js";
import type { TokenVerifier } from "./domain/auth.js";
import type { IdGenerator } from "./domain/matching.js";
import { type Clock, systemClock } from "./lib/clock.js";
import { type EnvSource, loadServerEnv } from "./lib/env.js";
import { type IdempotencyStore, createIdempotencyStore } from "./lib/idempotency.js";
import { createAuthMiddleware, createDevTokenVerifier } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import {
  type BlockRepository,
  createInMemoryBlockRepository,
} from "./repositories/block-repository.js";
import {
  type ConversationRepository,
  createInMemoryConversationRepository,
} from "./repositories/conversation-repository.js";
import {
  type DecisionRepository,
  createInMemoryDecisionRepository,
} from "./repositories/decision-repository.js";
import {
  type FriendshipRepository,
  createInMemoryFriendshipRepository,
} from "./repositories/friendship-repository.js";
import {
  type ProfileRepository,
  createInMemoryProfileRepository,
} from "./repositories/profile-repository.js";
import {
  type QueueRepository,
  createInMemoryQueueRepository,
} from "./repositories/queue-repository.js";
import {
  type ReportRepository,
  createInMemoryReportRepository,
} from "./repositories/report-repository.js";
import {
  type SparkRepository,
  createInMemorySparkRepository,
} from "./repositories/spark-repository.js";
import {
  type UserRepository,
  createInMemoryUserRepository,
} from "./repositories/user-repository.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createProfileService } from "./services/profile-service.js";
import { type RoomBlockEvictor, createSocialService } from "./services/social-service.js";
import {
  type BlockChecker,
  type DomainEventPublisher,
  createSparkService,
} from "./services/spark-service.js";

export type AppDependencies = {
  envSource?: EnvSource;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  profileRepository?: ProfileRepository;
  queueRepository?: QueueRepository;
  sparkRepository?: SparkRepository;
  decisionRepository?: DecisionRepository;
  friendshipRepository?: FriendshipRepository;
  blockRepository?: BlockRepository;
  conversationRepository?: ConversationRepository;
  reportRepository?: ReportRepository;
  idempotencyStore?: IdempotencyStore;
  clock?: Clock;
  idGenerator?: IdGenerator;
  isBlocked?: BlockChecker;
  evictFromRooms?: RoomBlockEvictor;
  onEvent?: DomainEventPublisher;
};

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

  const reportRepository = deps.reportRepository ?? createInMemoryReportRepository();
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
    evictFromRooms: deps.evictFromRooms,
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
    }),
  );

  return app;
}
