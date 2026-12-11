import type { Context, Hono, MiddlewareHandler } from "hono";
import { createFactory } from "hono/factory";
import type { AuthPrincipal } from "../domain/auth.js";

export type AppVariables = {
  requestId: string;
  auth: AuthPrincipal;
};

export type AppEnv = { Variables: AppVariables };

export type AppContext = Context<AppEnv>;

export type AppMiddleware = MiddlewareHandler<AppEnv>;

export type AppRouter = Hono<AppEnv>;

export const appFactory = createFactory<AppEnv>();

export function getRequestId(c: AppContext): string {
  return c.get("requestId");
}

export function setRequestId(c: AppContext, requestId: string): void {
  c.set("requestId", requestId);
}

export function getAuth(c: AppContext): AuthPrincipal {
  return c.get("auth");
}

export function setAuth(c: AppContext, principal: AuthPrincipal): void {
  c.set("auth", principal);
}
