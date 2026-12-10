import type { AuthPrincipal } from "../domain/auth.js";
import type { MiddlewareHandler } from "hono";

export type AppVariables = {
  requestId: string;
  auth: AuthPrincipal;
};

export type AppEnv = { Variables: AppVariables };

export type AppMiddleware = MiddlewareHandler<AppEnv>;
