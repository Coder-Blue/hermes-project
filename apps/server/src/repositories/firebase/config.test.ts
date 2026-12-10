import { describe, expect, it } from "vitest";

import { readFirebaseConfig } from "./config.js";

const emulatorEnvironment = {
  FIREBASE_MODE: "emulator",
  FIREBASE_PROJECT_ID: "demo-hermes",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIREBASE_DATABASE_EMULATOR_HOST: "127.0.0.1:9000",
};

describe("Firebase configuration", () => {
  it("accepts matching Firebase and Google Storage emulator hosts", () => {
    expect(
      readFirebaseConfig({
        ...emulatorEnvironment,
        FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
        STORAGE_EMULATOR_HOST: "http://127.0.0.1:9199",
        FIREBASE_STORAGE_BUCKET: "demo-hermes.firebasestorage.app",
      }).mode,
    ).toBe("emulator");
  });
  it("builds a demo database URL for local emulators", () => {
    expect(readFirebaseConfig(emulatorEnvironment)).toMatchObject({
      mode: "emulator",
      projectId: "demo-hermes",
      databaseUrl: "https://demo-hermes-default-rtdb.firebaseio.com",
    });
  });

  it.each([
    {},
    { ...emulatorEnvironment, FIREBASE_MODE: "test" },
    { ...emulatorEnvironment, FIREBASE_PROJECT_ID: "real-hermes" },
    { ...emulatorEnvironment, FIRESTORE_EMULATOR_HOST: undefined },
    { ...emulatorEnvironment, FIREBASE_AUTH_EMULATOR_HOST: undefined },
    { ...emulatorEnvironment, FIREBASE_DATABASE_EMULATOR_HOST: undefined },
    { ...emulatorEnvironment, FIRESTORE_EMULATOR_HOST: "remote.example:8080" },
    { ...emulatorEnvironment, FIRESTORE_EMULATOR_HOST: "http://localhost:8080" },
    { ...emulatorEnvironment, FIREBASE_DATABASE_EMULATOR_HOST: "localhost:65536" },
    { ...emulatorEnvironment, FIREBASE_AUTH_EMULATOR_HOST: "localhost:0" },
    { ...emulatorEnvironment, NODE_ENV: "production" },
    { ...emulatorEnvironment, FIREBASE_STORAGE_EMULATOR_HOST: "remote.example:9199" },
    { ...emulatorEnvironment, FIREBASE_STORAGE_BUCKET: "real-bucket" },
    { ...emulatorEnvironment, FIREBASE_DATABASE_URL: "https://real-db.firebaseio.com" },
  ])("rejects incomplete or unsafe configuration %#", (environment) => {
    expect(() => readFirebaseConfig(environment)).toThrowError(
      expect.objectContaining({ code: "FIREBASE_CONFIG_INVALID" }),
    );
  });

  it("requires explicit production configuration", () => {
    expect(
      readFirebaseConfig({
        FIREBASE_MODE: "production",
        FIREBASE_PROJECT_ID: "hermes-production",
        FIREBASE_DATABASE_URL:
          "https://hermes-production-default-rtdb.asia-southeast1.firebasedatabase.app",
      }),
    ).toMatchObject({ mode: "production", projectId: "hermes-production" });
  });

  it.each([
    { FIREBASE_DATABASE_URL: undefined },
    { FIREBASE_PROJECT_ID: "demo-hermes" },
    { FIREBASE_DATABASE_URL: "http://hermes.firebaseio.com" },
    { FIREBASE_DATABASE_URL: "https://someone.example" },
    { FIREBASE_DATABASE_URL: "https://user:secret@hermes.firebaseio.com" },
    { FIRESTORE_EMULATOR_HOST: "localhost:8080" },
    { FIREBASE_AUTH_EMULATOR_HOST: "localhost:9099" },
    { FIREBASE_DATABASE_EMULATOR_HOST: "localhost:9000" },
    { FIREBASE_STORAGE_EMULATOR_HOST: "localhost:9199" },
    { STORAGE_EMULATOR_HOST: "http://localhost:9199" },
  ])("rejects unsafe production settings %#", (overrides) => {
    expect(() =>
      readFirebaseConfig({
        FIREBASE_MODE: "production",
        FIREBASE_PROJECT_ID: "hermes-production",
        FIREBASE_DATABASE_URL: "https://hermes-production.firebaseio.com",
        ...overrides,
      }),
    ).toThrowError(expect.objectContaining({ code: "FIREBASE_CONFIG_INVALID" }));
  });

  it("does not include environment values in configuration errors", () => {
    expect(() => readFirebaseConfig({ FIREBASE_MODE: "secret-value" })).toThrowError(
      "Cấu hình Firebase không hợp lệ.",
    );
  });
});
