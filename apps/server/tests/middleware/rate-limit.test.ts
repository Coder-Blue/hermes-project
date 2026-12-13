import { describe, expect, it } from "vitest";
import { authHeaders, createTestApp } from "../support/helpers.js";

describe("HTTP rate limiting (M9.2)", () => {
  it("rate-limits auth endpoints with Retry-After and resets after the window", async () => {
    let nowMs = 1_700_000_000_000;
    const app = createTestApp({ clock: () => new Date(nowMs) });

    for (let attempt = 0; attempt < 30; attempt += 1) {
      const okResponse = await app.request("/api/v1/auth/session", {
        headers: authHeaders("dev-alice"),
      });

      expect(okResponse.status).toBe(200);
      expect(okResponse.headers.get("X-RateLimit-Limit")).toBe("30");
      expect(okResponse.headers.get("X-RateLimit-Remaining")).toBe(String(29 - attempt));
    }

    const limitedResponse = await app.request("/api/v1/auth/session", {
      headers: {
        ...authHeaders("dev-alice"),
        "X-Request-Id": "req-rate-auth",
      },
    });

    expect(limitedResponse.status).toBe(429);
    expect(limitedResponse.headers.get("Retry-After")).toBe("60");
    expect(limitedResponse.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(await limitedResponse.json()).toEqual({
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây.",
        requestId: "req-rate-auth",
      },
    });

    nowMs += 60_000;

    const recoveredResponse = await app.request("/api/v1/auth/session", {
      headers: authHeaders("dev-alice"),
    });

    expect(recoveredResponse.status).toBe(200);
  });

  it("rate-limits report creation independently per user", async () => {
    const app = createTestApp();

    await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeaders("dev-reporter"), "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Reporter" }),
    });

    await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeaders("dev-target"), "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Target" }),
    });

    for (let count = 0; count < 10; count += 1) {
      const response = await app.request("/api/v1/reports", {
        method: "POST",
        headers: { ...authHeaders("dev-reporter"), "Content-Type": "application/json" },
        body: JSON.stringify({
          reportedUserId: "target",
          category: "harassment",
          description: "Báo cáo vi phạm lần " + String(count + 1),
        }),
      });

      expect(response.status).toBe(201);
    }

    const blockedResponse = await app.request("/api/v1/reports", {
      method: "POST",
      headers: {
        ...authHeaders("dev-reporter"),
        "Content-Type": "application/json",
        "X-Request-Id": "req-rate-report",
      },
      body: JSON.stringify({
        reportedUserId: "target",
        category: "harassment",
        description: "Báo cáo vượt ngưỡng",
      }),
    });

    expect(blockedResponse.status).toBe(429);
    expect(blockedResponse.headers.get("Retry-After")).toBe("300");
    expect(await blockedResponse.json()).toMatchObject({
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        requestId: "req-rate-report",
      },
    });
  });

  it("rate-limits queue join, connect decision, message send, and direct call invite", async () => {
    const app = createTestApp();

    await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeaders("dev-user-a"), "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "User A" }),
    });

    for (let i = 0; i < 20; i += 1) {
      const joinRes = await app.request("/api/v1/spark/queue", {
        method: "POST",
        headers: { ...authHeaders("dev-user-a"), "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "casual", topics: ["music"] }),
      });

      expect([200, 400, 409]).toContain(joinRes.status);
    }

    const queueLimited = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: { ...authHeaders("dev-user-a"), "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "casual", topics: ["music"] }),
    });

    expect(queueLimited.status).toBe(429);

    for (let i = 0; i < 20; i += 1) {
      const decisionRes = await app.request("/api/v1/spark/sessions/missing-session/decision", {
        method: "POST",
        headers: {
          ...authHeaders("dev-user-a"),
          "Content-Type": "application/json",
          "Idempotency-Key": `dec-key-${String(i)}`,
        },
        body: JSON.stringify({ decision: "accepted" }),
      });

      expect([400, 404]).toContain(decisionRes.status);
    }

    const decisionLimited = await app.request("/api/v1/spark/sessions/missing-session/decision", {
      method: "POST",
      headers: {
        ...authHeaders("dev-user-a"),
        "Content-Type": "application/json",
        "Idempotency-Key": "dec-key-overflow",
      },
      body: JSON.stringify({ decision: "accepted" }),
    });

    expect(decisionLimited.status).toBe(429);

    for (let i = 0; i < 30; i += 1) {
      const msgRes = await app.request("/api/v1/conversations/missing-conv/messages", {
        method: "POST",
        headers: {
          ...authHeaders("dev-user-a"),
          "Content-Type": "application/json",
          "Idempotency-Key": `msg-key-${String(i)}`,
        },
        body: JSON.stringify({ body: "Xin chào" }),
      });

      expect(msgRes.status).toBe(404);
    }

    const msgLimited = await app.request("/api/v1/conversations/missing-conv/messages", {
      method: "POST",
      headers: {
        ...authHeaders("dev-user-a"),
        "Content-Type": "application/json",
        "Idempotency-Key": "msg-key-overflow",
      },
      body: JSON.stringify({ body: "Xin chào" }),
    });

    expect(msgLimited.status).toBe(429);

    for (let i = 0; i < 15; i += 1) {
      const callRes = await app.request("/api/v1/calls", {
        method: "POST",
        headers: {
          ...authHeaders("dev-user-a"),
          "Content-Type": "application/json",
          "Idempotency-Key": `call-key-${String(i)}`,
        },
        body: JSON.stringify({ calleeId: "missing-callee" }),
      });

      expect(callRes.status).toBe(404);
    }

    const callLimited = await app.request("/api/v1/calls", {
      method: "POST",
      headers: {
        ...authHeaders("dev-user-a"),
        "Content-Type": "application/json",
        "Idempotency-Key": "call-key-overflow",
      },
      body: JSON.stringify({ calleeId: "missing-callee" }),
    });

    expect(callLimited.status).toBe(429);
  });
});
