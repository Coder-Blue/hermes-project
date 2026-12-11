import { describe, expect, it } from "vitest";
import { loadServerEnv } from "../../src/lib/env.js";

describe("server environment", () => {
  it("uses safe defaults", () => {
    expect(loadServerEnv({})).toEqual({
      port: 3000,
      nodeEnv: "production",
      allowDevAuth: false,
    });
  });

  it("parses a valid port", () => {
    expect(loadServerEnv({ PORT: "8080" }).port).toBe(8080);
  });

  it("rejects an invalid port", () => {
    expect(() => loadServerEnv({ PORT: "0" })).toThrow();
    expect(() => loadServerEnv({ PORT: "not-a-port" })).toThrow();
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
