import { randomUUID } from "node:crypto";

import { getApps } from "firebase-admin/app";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFirebaseClients } from "./clients.js";

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv("FIREBASE_MODE", "emulator");
  vi.stubEnv("FIREBASE_PROJECT_ID", "demo-hermes");
  vi.stubEnv("FIREBASE_DATABASE_URL", undefined);
  vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
  vi.stubEnv("FIREBASE_DATABASE_EMULATOR_HOST", "127.0.0.1:9000");
  vi.stubEnv("NODE_ENV", "test");
});

describe("Firebase clients", () => {
  it("rejects invalid configuration before registering an app", async () => {
    vi.stubEnv("FIREBASE_MODE", "invalid");
    const appCount = getApps().length;

    await expect(createFirebaseClients(randomUUID())).rejects.toMatchObject({
      code: "FIREBASE_CONFIG_INVALID",
    });
    expect(getApps()).toHaveLength(appCount);
  });

  it("creates explicit clients without credentials for local emulators and releases them", async () => {
    const appName = randomUUID();
    const clients = await createFirebaseClients(appName);

    try {
      expect(getApps().find((app) => app.name === appName)?.options.projectId).toBe("demo-hermes");
      expect(clients.auth.app.name).toBe(appName);
      expect(clients.database.app.name).toBe(appName);
    } finally {
      await clients.close();
    }

    expect(getApps().some((app) => app.name === appName)).toBe(false);
  });

  it("maps duplicate initialization to a safe error without deleting the original app", async () => {
    const appName = randomUUID();
    const clients = await createFirebaseClients(appName);

    try {
      await expect(createFirebaseClients(appName)).rejects.toMatchObject({
        code: "FIREBASE_UNAVAILABLE",
      });
      expect(getApps().some((app) => app.name === appName)).toBe(true);
    } finally {
      await clients.close();
    }
  });
});
