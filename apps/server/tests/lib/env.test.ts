import { describe, expect, it } from "vitest";
import { loadServerEnv } from "../../src/lib/env.js";

describe("server environment", () => {
  it("uses safe defaults", () => {
    expect(loadServerEnv({})).toEqual({
      port: 3000,
      nodeEnv: "production",
      allowDevAuth: false,
      decisionWindowSeconds: 900,
      callRingTimeoutSeconds: 30,
    });
  });

  it("parses a valid port and decision window", () => {
    const env = loadServerEnv({ PORT: "8080", DECISION_WINDOW_SECONDS: "300" });

    expect(env.port).toBe(8080);
    expect(env.decisionWindowSeconds).toBe(300);
  });

  it("rejects an invalid port or decision window", () => {
    expect(() => loadServerEnv({ PORT: "0" })).toThrow();
    expect(() => loadServerEnv({ PORT: "not-a-port" })).toThrow();
    expect(() => loadServerEnv({ DECISION_WINDOW_SECONDS: "0" })).toThrow();
    expect(() => loadServerEnv({ DECISION_WINDOW_SECONDS: "100000" })).toThrow();
  });

  it("allows dev auth outside production", () => {
    expect(loadServerEnv({ NODE_ENV: "development", ALLOW_DEV_AUTH: "true" }).allowDevAuth).toBe(
      true,
    );
  });

  it("refuses dev auth in production", () => {
    expect(() => loadServerEnv({ NODE_ENV: "production", ALLOW_DEV_AUTH: "true" })).toThrow(
      "ALLOW_DEV_AUTH is not permitted when NODE_ENV is production",
    );
    expect(() => loadServerEnv({ ALLOW_DEV_AUTH: "true" })).toThrow(
      "ALLOW_DEV_AUTH is not permitted when NODE_ENV is production",
    );
  });
});
