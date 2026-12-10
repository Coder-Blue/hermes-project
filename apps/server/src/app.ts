import { Hono } from "hono";
import type { TokenVerifier } from "./domain/auth.js";
import type { AppEnv, AppMiddleware } from "./lib/app-env.js";
import { type EnvSource, loadServerEnv } from "./lib/env.js";
import { createAuthMiddleware, createDevTokenVerifier } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { createV1Router } from "./routes/v1.js";

export type AppDependencies = {
  envSource?: EnvSource;
  tokenVerifier?: TokenVerifier | null;
};

export function createApp(deps: AppDependencies = {}): Hono<AppEnv> {
  const env = loadServerEnv(deps.envSource ?? process.env);

  const tokenVerifier =
    deps.tokenVerifier !== undefined
      ? deps.tokenVerifier
      : env.allowDevAuth
        ? createDevTokenVerifier()
        : null;

  const authMiddleware: AppMiddleware = createAuthMiddleware(tokenVerifier);

  const app = new Hono<AppEnv>();

  app.use("*", requestIdMiddleware);
  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  app.get("/", (c) => c.text("Hermes server"));

  app.get("/health", (c) => {
    return c.json({ status: "ok", service: "hermes-server" });
  });

  app.route("/api/v1", createV1Router(authMiddleware));

  return app;
}
