import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../lib/app-env.js";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export const requestIdMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const incoming = c.req.header("X-Request-Id")?.trim();

  const requestId =
    incoming !== undefined && REQUEST_ID_PATTERN.test(incoming) ? incoming : crypto.randomUUID();

  c.set("requestId", requestId);

  try {
    await next();
  } finally {
    c.header("X-Request-Id", requestId);
  }
};
