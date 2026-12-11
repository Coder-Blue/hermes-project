import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createDefaultProfile } from "../../src/domain/profile.js";
import { createUserFromPrincipal } from "../../src/domain/user.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import { createFirestoreProfileRepository } from "../../src/repositories/firebase/profile-repository.js";
import { runUserRepositoryContractTests } from "../repositories/user-repository.contract.js";
import { runProfileRepositoryContractTests } from "../repositories/profile-repository.contract.js";
import { authHeaders } from "../support/helpers.js";

const nowIso = "2026-12-11T00:00:00.000Z";
let db: Firestore;

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f3-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const reset = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f3-tests/documents",
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

runUserRepositoryContractTests("Firestore emulator", () => createFirestoreUserRepository(db));

runProfileRepositoryContractTests("Firestore profile emulator", () =>
  createFirestoreProfileRepository(db),
);

function user(id: string) {
  return createUserFromPrincipal(
    { uid: id, email: `${id}@example.com`, phoneNumber: null, signInProvider: "password" },
    nowIso,
  );
}

describe("F3 persistence invariants", () => {
  it("stores snake_case private user data and no birth date in profiles", async () => {
    const users = createFirestoreUserRepository(db);
    const profiles = createFirestoreProfileRepository(db);
    await users.save({ ...user("alice"), birthDate: "2000-01-01" });
    await profiles.save(createDefaultProfile("alice", nowIso));
    const storedUser = await db.doc("users/alice").get();
    const storedProfile = await db.doc("profiles/alice").get();
    expect(storedUser.data()).toMatchObject({
      birth_date: "2000-01-01",
      sign_in_provider: "password",
      created_at: nowIso,
    });
    expect(storedUser.data()).not.toHaveProperty("birthDate");
    expect(storedProfile.data()).toHaveProperty("date_mode.matchable_fields", []);
    expect(storedProfile.data()).not.toHaveProperty("birth_date");
    expect(storedProfile.data()).not.toHaveProperty("birthDate");
  });

  it("atomically allows only one of two different first birth dates", async () => {
    const users = createFirestoreUserRepository(db);
    await users.save(user("race"));

    const results = await Promise.all([
      users.save({ ...user("race"), birthDate: "2000-01-01", displayName: "First" }),
      users.save({ ...user("race"), birthDate: "2001-01-01", displayName: "Second" }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual([
      { ok: false, reason: "BIRTH_DATE_IMMUTABLE" },
    ]);
    const stored = await users.findById("race");
    expect(["2000-01-01", "2001-01-01"]).toContain(stored?.birthDate);
  });

  it("loads each collection in one batch with input ordering and missing ids removed", async () => {
    const users = createFirestoreUserRepository(db);
    const profiles = createFirestoreProfileRepository(db);
    await users.save(user("alice"));
    await users.save(user("bob"));
    await profiles.save(createDefaultProfile("alice", nowIso));
    await profiles.save(createDefaultProfile("bob", nowIso));
    const getAll = vi.spyOn(db, "getAll");
    const loadedUsers = await users.findByIds(["bob", "missing", "alice", "bob"]);
    expect(loadedUsers.map((entry) => entry.id)).toEqual(["bob", "alice"]);
    expect(getAll).toHaveBeenCalledTimes(1);
    getAll.mockClear();
    const loadedProfiles = await profiles.findByUserIds(["bob", "missing", "alice", "bob"]);
    expect(loadedProfiles.map((entry) => entry.userId)).toEqual(["bob", "alice"]);
    expect(getAll).toHaveBeenCalledTimes(1);
    getAll.mockRestore();
  });

  it("rejects corrupt stored records without returning their contents", async () => {
    await db.doc("users/corrupt").set({ birth_date: "private-corrupt-value" });
    await db.doc("profiles/corrupt").set({ date_mode: { enabled: "invalid" } });
    const users = createFirestoreUserRepository(db);
    const profiles = createFirestoreProfileRepository(db);
    await expect(users.findById("corrupt")).rejects.toMatchObject({
      status: 503,
      code: "INVALID_STORED_DATA",
    });
    await expect(profiles.findByUserId("corrupt")).rejects.toMatchObject({
      status: 503,
      code: "INVALID_STORED_DATA",
    });
    await expect(users.findById("corrupt")).rejects.not.toThrow("private-corrupt-value");
  });

  it("persists M1 and M2 across app instances without exposing the private date", async () => {
    const users = createFirestoreUserRepository(db);
    const profiles = createFirestoreProfileRepository(db);

    const makeApp = () =>
      createApp({
        envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true" },
        userRepository: users,
        profileRepository: profiles,
        clock: () => new Date(nowIso),
      });

    const headers = authHeaders("dev-http-user");
    const app = makeApp();
    expect((await app.request("/api/v1/auth/session", { headers })).status).toBe(200);

    const verified = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Minh Anh" }),
    });

    expect(verified.status).toBe(200);
    const body = await verified.json();
    expect(body).toMatchObject({ user: { isAgeVerified: true }, needsAgeVerification: false });
    expect(JSON.stringify(body)).not.toContain("2000-01-01");
    expect(JSON.stringify(body)).not.toContain("birthDate");

    const profile = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        bio: "Xin chào",
        dateMode: {
          enabled: true,
          matchableFields: ["languages"],
          preferences: { languages: ["vi"] },
        },
      }),
    });

    expect(profile.status).toBe(200);
    const restarted = makeApp();
    const loaded = await restarted.request("/api/v1/profile", { headers });
    expect(loaded.status).toBe(200);
    expect(await loaded.json()).toMatchObject({
      profile: { bio: "Xin chào", dateMode: { enabled: true, preferences: { languages: ["vi"] } } },
    });

    const changed = await restarted.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2001-01-01", displayName: "Other" }),
    });

    expect(changed.status).toBe(409);
  });
});
