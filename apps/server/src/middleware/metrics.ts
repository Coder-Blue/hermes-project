import type { AppMiddleware } from "../context/app-context.js";
import type { MetricsRegistry } from "../lib/metrics.js";

const EXCLUDED_PATHS = new Set(["/metrics"]);

const STATIC_SEGMENTS = new Set([
  "api",
  "v1",
  "auth",
  "session",
  "verify-age",
  "profile",
  "spark",
  "queue",
  "sessions",
  "decision",
  "friends",
  "blocks",
  "presence",
  "reports",
  "conversations",
  "messages",
  "delivered",
  "read",
  "rooms",
  "join",
  "leave",
  "end",
  "sfu-token",
  "calls",
  "active",
  "accept",
  "decline",
  "realtime",
  "ws",
  "health",
  "ready",
  "status",
]);

export function normalizeMetricsRoute(path: string): string {
  const segments = path.split("/").filter((segment) => segment.length > 0);

  if (segments.length === 0) {
    return "/";
  }

  return `/${segments
    .map((segment) => {
      if (STATIC_SEGMENTS.has(segment) || segment.length <= 4) {
        return segment;
      }

      return ":id";
    })
    .join("/")}`;
}

export function createMetricsMiddleware(metrics: MetricsRegistry): AppMiddleware {
  return async (c, next) => {
    const startedAt = performance.now();
    let status = 500;

    try {
      await next();
      status = c.res.status;
    } finally {
      const path = c.req.path;

      if (!EXCLUDED_PATHS.has(path)) {
        metrics.record(
          c.req.method,
          normalizeMetricsRoute(path),
          status,
          performance.now() - startedAt,
        );
      }
    }
  };
}
