import { describe, expect, it } from "vitest";
import { createTestApp } from "./test-support/helpers.js";

describe("hermes server", () => {
  it("reports health", async () => {
    const response = await createTestApp().request("/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", service: "hermes-server" });
  });

  it("serves a plain welcome message", async () => {
    const response = await createTestApp().request("/");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Hermes server");
  });

  it("reports api v1 status", async () => {
    const response = await createTestApp().request("/api/v1/status");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ version: "v1", status: "ok" });
  });

  it("returns a structured not-found error", async () => {
    const response = await createTestApp().request("/missing");

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: {
        code: "NOT_FOUND",
        message: "Không tìm thấy tài nguyên yêu cầu.",
        requestId: expect.any(String),
      },
    });
  });

  it("echoes a valid request id", async () => {
    const response = await createTestApp().request("/health", {
      headers: { "X-Request-Id": "req-123" },
    });

    expect(response.headers.get("X-Request-Id")).toBe("req-123");
  });

  it("replaces an unsafe request id", async () => {
    const response = await createTestApp().request("/health", {
      headers: { "X-Request-Id": "unsafe id with spaces" },
    });

    expect(response.headers.get("X-Request-Id")).not.toBe("unsafe id with spaces");
  });

  it("keeps the request id on a not-found response", async () => {
    const response = await createTestApp().request("/missing", {
      headers: { "X-Request-Id": "req-404" },
    });

    const body = await response.json();

    expect(response.headers.get("X-Request-Id")).toBe("req-404");
    expect(body.error.requestId).toBe("req-404");
  });

  it("requires auth before revealing an unknown protected path", async () => {
    const response = await createTestApp().request("/api/v1/does-not-exist");

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });
});
