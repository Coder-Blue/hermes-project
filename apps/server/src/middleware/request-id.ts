import type { MiddlewareHandler } from "hono";

export interface RequestIdVariables {
  requestId: string;
}

/**
 * Accepts X-Request-Id or generates a UUID, echoing it in the response header.
 */
export const requestIdMiddleware: MiddlewareHandler<{
  Variables: RequestIdVariables;
}> = async (c, next) => {
  const incoming = c.req.header("X-Request-Id")?.trim();

  const requestId =
    incoming !== undefined && incoming.length > 0 ? incoming.slice(0, 128) : crypto.randomUUID();

  c.set("requestId", requestId);
  await next();
  c.header("X-Request-Id", requestId);
};
