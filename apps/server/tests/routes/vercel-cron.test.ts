import { describe, expect, it } from "vitest";
import { createTestApp } from "../support/helpers.js";

describe("Vercel cron sweep", () => {
  it("rejects a sweep without the cron secret", async () => {
    const app = createTestApp({ cronSecret: "a-very-long-cron-secret" });
    const response = await app.request("/internal/sweep");

    expect(response.status).toBe(401);
  });

  it("runs the connection and call sweeps with the cron secret", async () => {
    const app = createTestApp({ cronSecret: "a-very-long-cron-secret" });

    const response = await app.request("/internal/sweep", {
      headers: { Authorization: "Bearer a-very-long-cron-secret" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", connections: 0, calls: 0 });
  });

  it("does not expose the sweep route without a cron secret", async () => {
    const app = createTestApp();
    const response = await app.request("/internal/sweep");

    expect(response.status).toBe(404);
  });
});
