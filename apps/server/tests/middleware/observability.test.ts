import * as v from "valibot";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authHeaders, createTestApp } from "../support/helpers.js";

const completedLogSchema = v.object({
  level: v.literal("info"),
  message: v.literal("http.request.completed"),
  time: v.string(),
  requestId: v.string(),
  method: v.string(),
  path: v.string(),
  status: v.number(),
  durationMs: v.number(),
  userId: v.optional(v.string()),
});

describe("HTTP observability and readiness probe (M9.3)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports 200 ready when auth verifier and probes succeed", async () => {
    const app = createTestApp({
      readinessProbe: async () => ({ firestore: true, realtimeDb: true }),
    });

    const response = await app.request("/ready");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ready",
      service: "hermes-server",
      checks: {
        authVerifier: true,
        firestore: true,
        realtimeDb: true,
      },
    });
  });

  it("reports 503 not_ready when auth verifier is unconfigured or a probe fails", async () => {
    const unconfiguredApp = createTestApp({
      allowDevAuth: false,
      tokenVerifier: null,
    });

    const unconfiguredRes = await unconfiguredApp.request("/ready");

    expect(unconfiguredRes.status).toBe(503);
    expect(await unconfiguredRes.json()).toEqual({
      status: "not_ready",
      service: "hermes-server",
      checks: {
        authVerifier: false,
      },
    });

    const degradedApp = createTestApp({
      readinessProbe: async () => ({ firestore: false }),
    });

    const degradedRes = await degradedApp.request("/ready");

    expect(degradedRes.status).toBe(503);
    expect(await degradedRes.json()).toEqual({
      status: "not_ready",
      service: "hermes-server",
      checks: {
        authVerifier: true,
        firestore: false,
      },
    });
  });

  it("emits structured access logs without query-string tokens", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const app = createTestApp();

    const response = await app.request("/api/v1/auth/session?token=super-secret-query-token", {
      headers: {
        ...authHeaders("dev-alice"),
        "X-Request-Id": "req-obs-1",
      },
    });

    expect(response.status).toBe(200);

    const completedLine = logSpy.mock.calls
      .map((call) => String(call[0] ?? ""))
      .find((line) => line.includes('"message":"http.request.completed"'));

    expect(completedLine).toBeDefined();
    expect(completedLine).not.toContain("super-secret-query-token");
    expect(completedLine).not.toContain("dev-alice");

    const parsed = v.parse(completedLogSchema, JSON.parse(completedLine ?? "{}"));

    expect(parsed).toMatchObject({
      level: "info",
      message: "http.request.completed",
      requestId: "req-obs-1",
      method: "GET",
      path: "/api/v1/auth/session",
      status: 200,
      userId: "alice",
    });
    expect(parsed.durationMs).toBeGreaterThanOrEqual(0);
  });
});
