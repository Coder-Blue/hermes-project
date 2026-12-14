import { type AppDependencies, createApp } from "../../src/app.js";
import type { AppRouter } from "../../src/context/app-context.js";
import type { TokenVerifier } from "../../src/domain/auth.js";
import type { IdGenerator } from "../../src/domain/matching.js";
import type { Clock } from "../../src/lib/clock.js";
import type { EnvSource } from "../../src/lib/env.js";
import type { IdempotencyStore } from "../../src/lib/idempotency.js";
import type { BlockRepository } from "../../src/repositories/block-repository.js";
import type { ConversationRepository } from "../../src/repositories/conversation-repository.js";
import type { DecisionRepository } from "../../src/repositories/decision-repository.js";
import type { FriendshipRepository } from "../../src/repositories/friendship-repository.js";
import type { MessageRepository } from "../../src/repositories/message-repository.js";
import type { ProfileRepository } from "../../src/repositories/profile-repository.js";
import type { QueueRepository } from "../../src/repositories/queue-repository.js";
import type { ReportRepository } from "../../src/repositories/report-repository.js";
import type { RoomRepository } from "../../src/repositories/room-repository.js";
import type { SparkRepository } from "../../src/repositories/spark-repository.js";
import type { UserRepository } from "../../src/repositories/user-repository.js";
import type { RoomBlockEvictor } from "../../src/services/social-service.js";
import type { BlockChecker, DomainEventPublisher } from "../../src/services/spark-service.js";
import type { MetricsRegistry, RateLimiter, ReadinessProbe } from "../../src/types/runtime.js";

export type TestAppOptions = {
  allowDevAuth?: boolean;
  decisionWindowSeconds?: number;
  maxBodyBytes?: number;
  rateLimiter?: RateLimiter;
  readinessProbe?: ReadinessProbe;
  metrics?: MetricsRegistry;
  turnUrls?: string;
  turnSecret?: string;
  stunUrls?: string;
  cronSecret?: string;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  profileRepository?: ProfileRepository;
  queueRepository?: QueueRepository;
  sparkRepository?: SparkRepository;
  decisionRepository?: DecisionRepository;
  friendshipRepository?: FriendshipRepository;
  blockRepository?: BlockRepository;
  conversationRepository?: ConversationRepository;
  messageRepository?: MessageRepository;
  reportRepository?: ReportRepository;
  roomRepository?: RoomRepository;
  idempotencyStore?: IdempotencyStore;
  clock?: Clock;
  idGenerator?: IdGenerator;
  isBlocked?: BlockChecker;
  evictFromRooms?: RoomBlockEvictor;
  onEvent?: DomainEventPublisher;
};

export function createTestApp(options: TestAppOptions = {}): AppRouter {
  const envSource: EnvSource = {
    NODE_ENV: "test",
    ALLOW_DEV_AUTH: options.allowDevAuth === false ? "false" : "true",
    DECISION_WINDOW_SECONDS:
      options.decisionWindowSeconds === undefined
        ? undefined
        : String(options.decisionWindowSeconds),
    TURN_URLS: options.turnUrls,
    TURN_SECRET: options.turnSecret,
    STUN_URLS: options.stunUrls,
    CRON_SECRET: options.cronSecret,
  };

  const deps: AppDependencies = {
    envSource,
  };

  if (options.maxBodyBytes !== undefined) {
    deps.maxBodyBytes = options.maxBodyBytes;
  }

  if (options.rateLimiter !== undefined) {
    deps.rateLimiter = options.rateLimiter;
  }

  if (options.readinessProbe !== undefined) {
    deps.readinessProbe = options.readinessProbe;
  }

  if (options.metrics !== undefined) {
    deps.metrics = options.metrics;
  }

  if (options.tokenVerifier !== undefined) {
    deps.tokenVerifier = options.tokenVerifier;
  }

  if (options.userRepository !== undefined) {
    deps.userRepository = options.userRepository;
  }

  if (options.profileRepository !== undefined) {
    deps.profileRepository = options.profileRepository;
  }

  if (options.queueRepository !== undefined) {
    deps.queueRepository = options.queueRepository;
  }

  if (options.sparkRepository !== undefined) {
    deps.sparkRepository = options.sparkRepository;
  }

  if (options.decisionRepository !== undefined) {
    deps.decisionRepository = options.decisionRepository;
  }

  if (options.friendshipRepository !== undefined) {
    deps.friendshipRepository = options.friendshipRepository;
  }

  if (options.blockRepository !== undefined) {
    deps.blockRepository = options.blockRepository;
  }

  if (options.conversationRepository !== undefined) {
    deps.conversationRepository = options.conversationRepository;
  }

  if (options.messageRepository !== undefined) {
    deps.messageRepository = options.messageRepository;
  }

  if (options.reportRepository !== undefined) {
    deps.reportRepository = options.reportRepository;
  }

  if (options.roomRepository !== undefined) {
    deps.roomRepository = options.roomRepository;
  }

  if (options.idempotencyStore !== undefined) {
    deps.idempotencyStore = options.idempotencyStore;
  }

  if (options.clock !== undefined) {
    deps.clock = options.clock;
  }

  if (options.idGenerator !== undefined) {
    deps.idGenerator = options.idGenerator;
  }

  if (options.isBlocked !== undefined) {
    deps.isBlocked = options.isBlocked;
  }

  if (options.evictFromRooms !== undefined) {
    deps.evictFromRooms = options.evictFromRooms;
  }

  if (options.onEvent !== undefined) {
    deps.onEvent = options.onEvent;
  }

  return createApp(deps);
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}
