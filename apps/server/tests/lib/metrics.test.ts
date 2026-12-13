import { describe, expect, it } from "vitest";
import { createMetricsRegistry } from "../../src/lib/metrics.js";
import { normalizeMetricsRoute } from "../../src/middleware/metrics.js";
import { createTestApp } from "../support/helpers.js";

describe("HTTP metrics", () => {
  it("renders Prometheus counters and duration summaries per route", async () => {
    const metrics = createMetricsRegistry();
    const app = createTestApp({ metrics });

    await app.request("/health");
    await app.request("/health");
    await app.request("/api/v1/status");

    const response = await app.request("/metrics");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain");

    const text = await response.text();

    expect(text).toContain(
      'hermes_http_requests_total{method="GET",route="/health",status="200"} 2',
    );
    expect(text).toContain(
      'hermes_http_requests_total{method="GET",route="/api/v1/status",status="200"}',
    );
    expect(text).toContain(
      'hermes_http_request_duration_seconds_bucket{method="GET",route="/health",status="200",le="0.05"} 2',
    );
    expect(text).toContain(
      'hermes_http_request_duration_seconds_bucket{method="GET",route="/health",status="200",le="+Inf"} 2',
    );
    expect(text).toContain("hermes_http_request_duration_seconds_sum");
    expect(text).not.toContain("Authorization");
    expect(text).not.toContain("Bearer");
  });

  it("does not expose request headers, bodies, or the metrics request itself", async () => {
    const metrics = createMetricsRegistry();
    const app = createTestApp({ metrics });

    await app.request("/api/v1/auth/session", {
      headers: { Authorization: "Bearer dev-secret-token" },
    });
    await app.request("/metrics");

    const text = await metrics.render();

    expect(text).not.toContain("dev-secret-token");
    expect(text).not.toContain('route="/metrics"');
  });

  it("normalizes dynamic ids to bounded route labels", () => {
    expect(normalizeMetricsRoute("/api/v1/conversations/conv_u1:u2/messages")).toBe(
      "/api/v1/conversations/:id/messages",
    );
    expect(normalizeMetricsRoute("/api/v1/rooms/room-12345/sfu-token")).toBe(
      "/api/v1/rooms/:id/sfu-token",
    );
    expect(normalizeMetricsRoute("/api/v1/friends/blocked-user-1")).toBe("/api/v1/friends/:id");
    expect(normalizeMetricsRoute("/api/v1/friends/ab")).toBe("/api/v1/friends/:id");
    expect(normalizeMetricsRoute("/api/v1/rooms/abc")).toBe("/api/v1/rooms/:id");
    expect(normalizeMetricsRoute("/health")).toBe("/health");
  });

  it("caps the number of series and escapes labels", () => {
    const metrics = createMetricsRegistry(2);

    metrics.record("GET", '/a"b', 200, 10);
    metrics.record("GET", "/two", 200, 20);
    metrics.record("GET", "/three", 200, 30);

    expect(metrics.size()).toBe(2);
    expect(metrics.render()).toContain('route="/a\\"b"');
    expect(metrics.render()).not.toContain("/three");
  });
});
