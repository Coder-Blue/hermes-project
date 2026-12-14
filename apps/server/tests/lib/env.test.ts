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
      maxBodyBytes: 65536,
      persistence: "memory",
      redisUrl: null,
      cronSecret: null,
    });
  });

  it("parses Vercel Redis and cron settings", () => {
    const env = loadServerEnv({
      REDIS_URL: "rediss://default:password@redis.example:6379",
      CRON_SECRET: "a-very-long-cron-secret",
    });

    expect(env.redisUrl).toBe("rediss://default:password@redis.example:6379");
    expect(env.cronSecret).toBe("a-very-long-cron-secret");
  });

  it("rejects a short cron secret", () => {
    expect(() => loadServerEnv({ CRON_SECRET: "short" })).toThrow();
  });

  it("selects Firestore persistence explicitly", () => {
    expect(
      loadServerEnv({
        NODE_ENV: "development",
        FIREBASE_MODE: "emulator",
        FIREBASE_PROJECT_ID: "demo-hermes",
        GCLOUD_PROJECT: "demo-hermes",
        FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
        FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
        FIREBASE_DATABASE_EMULATOR_HOST: "127.0.0.1:9000",
        PERSISTENCE: "firestore",
      }).persistence,
    ).toBe("firestore");
  });

  it("rejects an unknown persistence mode", () => {
    expect(() => loadServerEnv({ PERSISTENCE: "sqlite" })).toThrow();
  });

  it("requires Firestore persistence when production Firebase is configured", () => {
    const productionFirebase = {
      NODE_ENV: "production",
      ALLOW_DEV_AUTH: "false",
      FIREBASE_MODE: "production",
      FIREBASE_PROJECT_ID: "hermes-project-209b6",
    };

    expect(() => loadServerEnv(productionFirebase)).toThrow(
      "PERSISTENCE=firestore is required when FIREBASE_MODE=production",
    );
    expect(loadServerEnv({ ...productionFirebase, PERSISTENCE: "firestore" }).persistence).toBe(
      "firestore",
    );
  });

  it("parses a valid port, decision window, and max body bytes", () => {
    const env = loadServerEnv({
      PORT: "8080",
      DECISION_WINDOW_SECONDS: "300",
      MAX_BODY_BYTES: "16384",
    });

    expect(env.port).toBe(8080);
    expect(env.decisionWindowSeconds).toBe(300);
    expect(env.maxBodyBytes).toBe(16384);
  });

  it("rejects an invalid port, decision window, or max body bytes", () => {
    expect(() => loadServerEnv({ PORT: "0" })).toThrow();
    expect(() => loadServerEnv({ PORT: "not-a-port" })).toThrow();
    expect(() => loadServerEnv({ DECISION_WINDOW_SECONDS: "0" })).toThrow();
    expect(() => loadServerEnv({ DECISION_WINDOW_SECONDS: "100000" })).toThrow();
    expect(() => loadServerEnv({ MAX_BODY_BYTES: "512" })).toThrow();
    expect(() => loadServerEnv({ MAX_BODY_BYTES: "2000000" })).toThrow();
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
