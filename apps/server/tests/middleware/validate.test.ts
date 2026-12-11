import { Hono } from "hono";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import type { AppEnv } from "../../src/lib/app-env.js";
import { errorHandler } from "../../src/middleware/error.js";
import { requestIdMiddleware } from "../../src/middleware/request-id.js";
import { parseJsonBody, parseParams, parseQuery } from "../../src/middleware/validate.js";

const BodySchema = v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.minLength(2, "Tên tối thiểu 2 ký tự.")),
});

const ParamsSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^\d+$/, "Mã phải là số.")),
});

const QuerySchema = v.object({
  limit: v.optional(
    v.pipe(
      v.string(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(100),
    ),
  ),
});

function createValidationApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use("*", requestIdMiddleware);
  app.onError(errorHandler);

  app.post("/body", async (c) => c.json(await parseJsonBody(c, BodySchema)));
  app.get("/params/:id", (c) => c.json(parseParams(c, ParamsSchema)));
  app.get("/query", (c) => c.json(parseQuery(c, QuerySchema)));

  return app;
}

describe("valibot request parsing", () => {
  it("returns typed body output", async () => {
    const response = await createValidationApp().request("/body", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "  Minh Anh  " }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: "Minh Anh" });
  });

  it("rejects malformed json", async () => {
    const response = await createValidationApp().request("/body", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "INVALID_JSON" } });
  });

  it("reports body issue paths and messages", async () => {
    const response = await createValidationApp().request("/body", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "A" }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        details: [{ path: "body.name", message: "Tên tối thiểu 2 ký tự." }],
      },
    });
  });

  it("rejects unknown body fields on strict objects with a Vietnamese detail", async () => {
    const response = await createValidationApp().request("/body", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Minh Anh", isAdmin: true }),
    });

    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    expect(body.error.details[0].message).toBe("Dữ liệu chứa trường không được phép.");
  });

  it("validates path parameters", async () => {
    const app = createValidationApp();
    const accepted = await app.request("/params/42");
    const rejected = await app.request("/params/abc");

    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toEqual({ id: "42" });
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toMatchObject({
      error: {
        code: "INVALID_PATH_PARAMETER",
        details: [{ path: "params.id", message: "Mã phải là số." }],
      },
    });
  });

  it("validates and transforms query parameters", async () => {
    const app = createValidationApp();
    const accepted = await app.request("/query?limit=25");
    const rejected = await app.request("/query?limit=0");
    const rejectedBody = await rejected.json();

    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toEqual({ limit: 25 });
    expect(rejected.status).toBe(400);
    expect(rejectedBody).toMatchObject({
      error: { code: "INVALID_QUERY", details: [{ path: "query.limit" }] },
    });
    expect(rejectedBody.error.details[0].message).toBe("Giá trị quá ngắn hoặc quá nhỏ.");
  });
});
