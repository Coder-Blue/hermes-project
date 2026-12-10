import { createApp, type AppDependencies } from "../app.js";
import type { TokenVerifier } from "../domain/auth.js";
import type { AppEnv } from "../lib/app-env.js";
import type { Hono } from "hono";

export type TestAppOptions = {
  allowDevAuth?: boolean;
  tokenVerifier?: TokenVerifier | null;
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

  return createApp(deps);
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}
