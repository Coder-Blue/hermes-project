import type { Hono } from "hono";
import { type AppDependencies, createApp } from "../../src/app.js";
import type { TokenVerifier } from "../../src/domain/auth.js";
import type { AppEnv } from "../../src/lib/app-env.js";
import type { Clock } from "../../src/lib/clock.js";
import type { UserRepository } from "../../src/repositories/user-repository.js";

export type TestAppOptions = {
  allowDevAuth?: boolean;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  clock?: Clock;
};

export function createTestApp(options: TestAppOptions = {}): Hono<AppEnv> {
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

  if (options.clock !== undefined) {
    deps.clock = options.clock;
  }

  return createApp(deps);
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}
