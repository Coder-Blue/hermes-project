import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { AppError } from "../../src/lib/app-error.js";
import type { AppEnv } from "../../src/lib/app-env.js";
import { errorHandler, notFoundHandler } from "../../src/middleware/error.js";
import { requestIdMiddleware } from "../../src/middleware/request-id.js";

function createErrorApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use("*", requestIdMiddleware);
  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  app.get("/known", () => {
    throw new AppError(409, "KNOWN_FAILURE", "Trạng thái không hợp lệ.");
  });

  app.get("/unknown", () => {
    throw new Error("secret stack detail");
  });

  return app;
}

describe("error middleware", () => {
  it("maps app errors to the stable error shape", async () => {
    const response = await createErrorApp().request("/known", {
      headers: { "X-Request-Id": "req-known" },
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: {
        code: "KNOWN_FAILURE",
        message: "Trạng thái không hợp lệ.",
        requestId: "req-known",
      },
    });
  });

  it("hides unknown error details", async () => {
    const response = await createErrorApp().request("/unknown");
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toMatchObject({
      error: {
        code: "INTERNAL_ERROR",
        message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.",
        requestId: expect.any(String),
      },
    });
    expect(JSON.stringify(body)).not.toContain("secret stack detail");
  });

  it("returns a structured 404", async () => {
    const response = await createErrorApp().request("/absent");

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
