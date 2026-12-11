import { type AppMiddleware, type AppRouter, appFactory } from "./context/app-context.js";
import type { TokenVerifier } from "./domain/auth.js";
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
  type UserRepository,
  createInMemoryUserRepository,
} from "./repositories/user-repository.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createProfileService } from "./services/profile-service.js";

export type AppDependencies = {
  envSource?: EnvSource;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  profileRepository?: ProfileRepository;
  clock?: Clock;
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
  const clock = deps.clock ?? systemClock;
  const authService = createAuthService({ users: userRepository, clock });

  const profileService = createProfileService({
    users: userRepository,
    profiles: profileRepository,
    clock,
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

  app.route("/api/v1", createV1Router(authMiddleware, authService, profileService));

  return app;
}
