import { describe, expect, it } from "vitest";

import app from "./index.js";

describe("hermes server", () => {
  it("reports healthy", async () => {
    const response = await app.request("/health");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ status: "ok", service: "hermes-server" });
  });

  it("serves the welcome message", async () => {
    const response = await app.request("/");

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Hello Hono!");
  });

  it("reports api v1 status", async () => {
    const response = await app.request("/api/v1/status");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ version: "v1", status: "ok" });
  });
});
