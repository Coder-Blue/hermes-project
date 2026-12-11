import { createFactory } from "hono/factory";
import type { AuthPrincipal } from "../types/domain.js";
import type { AppContext, AppEnv, AppMiddleware, AppRouter, AppVariables } from "../types/http.js";

export type { AppContext, AppEnv, AppMiddleware, AppRouter, AppVariables };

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
