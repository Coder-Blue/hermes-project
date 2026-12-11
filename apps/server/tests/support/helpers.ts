import { type AppDependencies, createApp } from "../../src/app.js";
import type { AppRouter } from "../../src/context/app-context.js";
import type { TokenVerifier } from "../../src/domain/auth.js";
import type { IdGenerator } from "../../src/domain/matching.js";
import type { Clock } from "../../src/lib/clock.js";
import type { ProfileRepository } from "../../src/repositories/profile-repository.js";
import type { QueueRepository } from "../../src/repositories/queue-repository.js";
import type { UserRepository } from "../../src/repositories/user-repository.js";
import type { BlockChecker } from "../../src/services/spark-service.js";

export type TestAppOptions = {
  allowDevAuth?: boolean;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  profileRepository?: ProfileRepository;
  queueRepository?: QueueRepository;
  clock?: Clock;
  idGenerator?: IdGenerator;
  isBlocked?: BlockChecker;
};

export function createTestApp(options: TestAppOptions = {}): AppRouter {
  const deps: AppDependencies = {
    envSource: {
      NODE_ENV: "test",
      ALLOW_DEV_AUTH: options.allowDevAuth === false ? "false" : "true",
    },
  };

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

  if (options.clock !== undefined) {
    deps.clock = options.clock;
  }

  if (options.idGenerator !== undefined) {
    deps.idGenerator = options.idGenerator;
  }

  if (options.isBlocked !== undefined) {
    deps.isBlocked = options.isBlocked;
  }

  return createApp(deps);
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}
