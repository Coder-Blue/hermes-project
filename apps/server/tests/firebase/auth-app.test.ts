import { generateKeyPairSync } from "node:crypto";
import { type App, deleteApp } from "firebase-admin/app";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type FirebaseAuthEnvSource,
  createFirebaseAuthApp,
} from "../../src/repositories/firebase/auth-app.js";

const apps: App[] = [];
const ambientAuthEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

beforeEach(() => {
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
});

const productionEnv = {
  FIREBASE_MODE: "production",
  FIREBASE_PROJECT_ID: "hermes-project-209b6",
};

const emulatorEnv = {
  NODE_ENV: "test",
  FIREBASE_MODE: "emulator",
  FIREBASE_PROJECT_ID: "demo-hermes",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_DATABASE_EMULATOR_HOST: "127.0.0.1:9000",
};

function initialize(source: FirebaseAuthEnvSource = productionEnv): App {
  const app = createFirebaseAuthApp(source);
  apps.push(app);

  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => deleteApp(app)));
  vi.unstubAllEnvs();

  if (ambientAuthEmulatorHost === undefined) {
    delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  } else {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = ambientAuthEmulatorHost;
  }
});

describe("Firebase Auth app credentials", () => {
  it("uses host application-default credentials without a developer path", () => {
    const app = initialize();
    expect(app.options.projectId).toBe("hermes-project-209b6");
    expect(app.options.credential).toBeDefined();
  });

  it("gives each caller ownership of an independent app", () => {
    expect(initialize()).not.toBe(initialize());
  });

  it("accepts service-account secrets from the environment", () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });

    const app = initialize({
      ...productionEnv,
      FIREBASE_CLIENT_EMAIL: "auth@hermes-project-209b6.iam.gserviceaccount.com",
      FIREBASE_PRIVATE_KEY: privateKey.replaceAll("\n", "\\n"),
    });

    expect(app.options.credential).toBeDefined();
  });

  it.each([
    { FIREBASE_CLIENT_EMAIL: "auth@example.com" },
    { FIREBASE_PRIVATE_KEY: "private-value" },
    { FIREBASE_CLIENT_EMAIL: "", FIREBASE_PRIVATE_KEY: "private-value" },
    { FIREBASE_CLIENT_EMAIL: "auth@example.com", FIREBASE_PRIVATE_KEY: "" },
    { FIREBASE_CLIENT_EMAIL: "not-an-email", FIREBASE_PRIVATE_KEY: "private-value" },
    { FIREBASE_CLIENT_EMAIL: "auth@example.com", FIREBASE_PRIVATE_KEY: "invalid-key" },
  ])("rejects incomplete or invalid secrets without echoing them", (credentials) => {
    expect(() => initialize({ ...productionEnv, ...credentials })).toThrow(
      "Không thể khởi tạo dịch vụ xác thực Firebase.",
    );
    expect(() => initialize({ ...productionEnv, ...credentials })).not.toThrow("private-value");
  });

  it("refuses unsigned emulator tokens in production even with an injected env source", () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
    expect(() => initialize()).toThrow();
  });

  it("rejects a disabled Firebase mode", () => {
    expect(() => initialize({})).toThrow();
    expect(() => initialize({ ...productionEnv, FIREBASE_MODE: "disabled" })).toThrow();
  });

  it("initializes a demo app only with a matching emulator environment", () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
    expect(initialize(emulatorEnv).options.projectId).toBe("demo-hermes");
  });

  it.each([
    { FIREBASE_CLIENT_EMAIL: "auth@example.com" },
    { FIREBASE_PRIVATE_KEY: "not-for-the-emulator" },
  ])("refuses production secrets in emulator mode", (credentials) => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
    expect(() => initialize({ ...emulatorEnv, ...credentials })).toThrow();
  });

  it("rejects an emulator host that differs from the SDK process environment", () => {
    expect(() =>
      initialize({
        NODE_ENV: "test",
        FIREBASE_MODE: "emulator",
        FIREBASE_PROJECT_ID: "demo-hermes",
        FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
        FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
        FIREBASE_DATABASE_EMULATOR_HOST: "127.0.0.1:9000",
      }),
    ).toThrow();
  });
});
