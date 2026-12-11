import { type AppMiddleware, appFactory, setRequestId } from "../context/app-context.js";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export const requestIdMiddleware: AppMiddleware = appFactory.defineMiddleware(async (c, next) => {
  const incoming = c.req.header("X-Request-Id")?.trim();

  const requestId =
    incoming !== undefined && REQUEST_ID_PATTERN.test(incoming) ? incoming : crypto.randomUUID();

  setRequestId(c, requestId);

  try {
    await next();
  } finally {
    c.header("X-Request-Id", requestId);
  }
});
