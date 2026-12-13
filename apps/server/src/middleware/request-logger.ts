import { type AppMiddleware, appFactory, getRequestId } from "../context/app-context.js";
import { logger } from "../lib/logger.js";

export const requestLoggerMiddleware: AppMiddleware = appFactory.defineMiddleware(
  async (c, next) => {
    const startMs = performance.now();

    await next();

    const durationMs = Math.max(0, Math.round((performance.now() - startMs) * 100) / 100);
    const principal = c.var.auth;

    logger.info("http.request.completed", {
      requestId: getRequestId(c),
      method: c.req.method.toUpperCase(),
      path: c.req.path,
      status: c.res.status,
      durationMs,
      userId: principal?.uid,
    });
  },
);
