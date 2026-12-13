import { describe, expect, it } from "vitest";
import { loadServerEnv } from "../../src/lib/env.js";

const emulatorEnv = {
  NODE_ENV: "development",
  GCLOUD_PROJECT: "demo-hermes",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_DATABASE_EMULATOR_HOST: "127.0.0.1:9000",
};

const productionEnv = {
  PERSISTENCE: "firestore",
  FIREBASE_MODE: "production",
  FIREBASE_PROJECT_ID: "hermes-project-209b6",
  FIREBASE_DATABASE_URL:
    "https://hermes-project-209b6-default-rtdb.asia-southeast1.firebasedatabase.app",
};

describe("Firebase production environment", () => {
  it("accepts portable server configuration without a local credential path", () => {
    expect(() => loadServerEnv(productionEnv)).not.toThrow();
  });

  it.each(["unknown", "", "local"])("rejects unsupported mode %s", (mode) => {
    expect(() => loadServerEnv({ ...productionEnv, FIREBASE_MODE: mode })).toThrow();
  });

  it.each([undefined, "", "demo-hermes", "../project"])(
    "rejects invalid production project %s",
    (projectId) => {
      expect(() => loadServerEnv({ ...productionEnv, FIREBASE_PROJECT_ID: projectId })).toThrow();
    },
  );

  it.each([
    "http://hermes-project-209b6-default-rtdb.firebaseio.com",
    "https://example.com",
    "https://example.com/hermes.firebaseio.com",
    "https://hermes.firebaseio.com@evil.example",
  ])("rejects invalid Database URL %s", (url) => {
    expect(() => loadServerEnv({ ...productionEnv, FIREBASE_DATABASE_URL: url })).toThrow();
  });

  it("rejects emulator hosts with production mode even in development", () => {
    expect(() =>
      loadServerEnv({ ...emulatorEnv, ...productionEnv, NODE_ENV: "development" }),
    ).toThrow();
  });

  it("rejects dev authentication with production Firebase", () => {
    expect(() =>
      loadServerEnv({ ...productionEnv, NODE_ENV: "development", ALLOW_DEV_AUTH: "true" }),
    ).toThrow();
  });

  it("rejects emulator mode without emulator hosts", () => {
    expect(() => loadServerEnv({ NODE_ENV: "development", FIREBASE_MODE: "emulator" })).toThrow();
  });

  it("rejects disabled mode with emulator hosts", () => {
    expect(() => loadServerEnv({ ...emulatorEnv, FIREBASE_MODE: "disabled" })).toThrow();
  });

  it("rejects conflicting emulator project ids", () => {
    expect(() =>
      loadServerEnv({
        ...emulatorEnv,
        FIREBASE_MODE: "emulator",
        FIREBASE_PROJECT_ID: "demo-other",
      }),
    ).toThrow();
  });
});

describe("Firebase emulator environment", () => {
  it("accepts a complete local environment without credentials", () => {
    expect(loadServerEnv(emulatorEnv).nodeEnv).toBe("development");
  });

  it("accepts localhost addresses", () => {
    expect(() =>
      loadServerEnv({ ...emulatorEnv, FIRESTORE_EMULATOR_HOST: "localhost:8080" }),
    ).not.toThrow();
  });

  it("allows development authentication with emulators", () => {
    expect(() => loadServerEnv({ ...emulatorEnv, ALLOW_DEV_AUTH: "true" })).not.toThrow();
  });

  it("does not enable Firebase for a project id alone", () => {
    expect(() => loadServerEnv({ GCLOUD_PROJECT: "hermes-project-209b6" })).not.toThrow();
  });

  it("rejects emulator configuration in production", () => {
    expect(() => loadServerEnv({ ...emulatorEnv, NODE_ENV: "production" })).toThrow();
  });

  it("rejects live project ids for local emulators", () => {
    expect(() =>
      loadServerEnv({ ...emulatorEnv, GCLOUD_PROJECT: "hermes-project-209b6" }),
    ).toThrow();
  });

  it.each([
    "GCLOUD_PROJECT",
    "FIREBASE_AUTH_EMULATOR_HOST",
    "FIRESTORE_EMULATOR_HOST",
    "FIREBASE_DATABASE_EMULATOR_HOST",
  ])("rejects missing %s when emulators are configured", (key) => {
    expect(() => loadServerEnv({ ...emulatorEnv, [key]: undefined })).toThrow();
  });

  it.each([
    "http://127.0.0.1:8080",
    "0.0.0.0:8080",
    "example.com:8080",
    "127.0.0.1:0",
    "127.0.0.1:65536",
    "127.0.0.1:abc",
    "127.0.0.1:8080/path",
    "",
  ])("rejects an invalid emulator host: %s", (host) => {
    expect(() => loadServerEnv({ ...emulatorEnv, FIRESTORE_EMULATOR_HOST: host })).toThrow();
  });
});
