import { randomUUID } from "node:crypto";
import { type AppMiddleware, type AppRouter, appFactory } from "./context/app-context.js";
import type { TokenVerifier } from "./domain/auth.js";
import type { IdGenerator } from "./domain/matching.js";
import { type Clock, systemClock } from "./lib/clock.js";
import { type EnvSource, loadServerEnv } from "./lib/env.js";
import { createAuthMiddleware, createDevTokenVerifier } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import {
  type ProfileRepository,
  createInMemoryProfileRepository,
} from "./repositories/profile-repository.js";
import {
  type QueueRepository,
  createInMemoryQueueRepository,
} from "./repositories/queue-repository.js";
import {
  type UserRepository,
  createInMemoryUserRepository,
} from "./repositories/user-repository.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createProfileService } from "./services/profile-service.js";
import { type BlockChecker, createSparkService } from "./services/spark-service.js";

export type AppDependencies = {
  envSource?: EnvSource;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  profileRepository?: ProfileRepository;
  queueRepository?: QueueRepository;
  clock?: Clock;
  idGenerator?: IdGenerator;
  isBlocked?: BlockChecker;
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
  const clock = deps.clock ?? systemClock;
  const idGenerator = deps.idGenerator ?? (() => randomUUID());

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
    clock,
    idGenerator,
    isBlocked: deps.isBlocked,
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

  app.route("/api/v1", createV1Router(authMiddleware, authService, profileService, sparkService));

  return app;
}
