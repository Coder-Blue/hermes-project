import { type AppContext, type AppMiddleware, appFactory } from "../context/app-context.js";
import { appError } from "../lib/app-error.js";
import type { RateLimitPolicy, RateLimiter } from "../types/runtime.js";

function resolveActorKey(c: AppContext): string {
  const principal = c.var.auth;

  if (principal !== undefined && principal.uid.trim().length > 0) {
    return `user:${principal.uid}`;
  }

  return "anonymous";
}

export function createRateLimitMiddleware(
  limiter: RateLimiter,
  policy: RateLimitPolicy,
): AppMiddleware {
  return appFactory.defineMiddleware(async (c, next) => {
    const decision = await limiter.consume({
      scope: policy.scope,
      key: resolveActorKey(c),
      maxRequests: policy.maxRequests,
      windowSeconds: policy.windowSeconds,
    });

    c.header("X-RateLimit-Limit", String(decision.limit));
    c.header("X-RateLimit-Remaining", String(decision.remaining));
    c.header("X-RateLimit-Reset", String(decision.resetAtEpochSeconds));

    if (!decision.allowed) {
      c.header("Retry-After", String(decision.retryAfterSeconds));
      throw appError(
        429,
        "RATE_LIMIT_EXCEEDED",
        "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây.",
      );
    }

    await next();
  });
}
