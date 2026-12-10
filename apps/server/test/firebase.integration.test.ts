import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createFirebaseClients } from "../src/repositories/firebase/clients.js";
import { readFirebaseConfig } from "../src/repositories/firebase/config.js";
import { createProfileRepository } from "../src/repositories/profiles.js";

let clients: Awaited<ReturnType<typeof createFirebaseClients>>;
let rules: RulesTestEnvironment;
const profileUserIds = new Set<string>();

function newProfileUserId() {
  const userId = randomUUID();
  profileUserIds.add(userId);

  return userId;
}

const input = {
  display_name: "Minh Anh",
  bio: "Xin chào",
  languages: ["vi"],
  interests: ["Âm nhạc"],
};

beforeAll(async () => {
  const config = readFirebaseConfig(process.env);

  if (config.mode !== "emulator") {
    throw new Error("Firebase integration tests require local demo emulators");
  }

  clients = await createFirebaseClients(randomUUID());
  rules = await initializeTestEnvironment({
    projectId: config.projectId,
    firestore: { rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") },
    database: { rules: await readFile(new URL("../database.rules.json", import.meta.url), "utf8") },
  });
}, 30_000);

afterAll(async () => {
  if (clients) {
    await Promise.all(
      [...profileUserIds].map((userId) => clients.firestore.doc(`profiles/${userId}`).delete()),
    );
    await clients.close();
  }

  if (rules) {
    await rules.cleanup();
  }
});

describe("Firestore profile repository", () => {
  it("creates and reads a profile with server timestamps", async () => {
    const repository = createProfileRepository(clients.firestore);
    const userId = newProfileUserId();
    await repository.save(userId, input);
    const profile = await repository.get(userId);

    expect(profile).toMatchObject({ ...input, user_id: userId });
    expect(profile?.created_at).toEqual(expect.any(Number));
    expect(profile?.updated_at).toBe(profile?.created_at);
  });

  it("returns null for a missing profile", async () => {
    const repository = createProfileRepository(clients.firestore);
    expect(await repository.get(randomUUID())).toBeNull();
  });

  it("updates editable fields without replacing server metadata or future profile fields", async () => {
    const repository = createProfileRepository(clients.firestore);
    const userId = newProfileUserId();
    await repository.save(userId, input);
    const first = await repository.get(userId);
    await clients.firestore.doc(`profiles/${userId}`).update({ date_mode_enabled: false });
    await repository.save(userId, { ...input, display_name: "Tên mới" });
    const updated = await repository.get(userId);
    const stored = await clients.firestore.doc(`profiles/${userId}`).get();

    expect(updated?.display_name).toBe("Tên mới");
    expect(updated?.created_at).toBe(first?.created_at);
    expect(updated).not.toHaveProperty("date_mode_enabled");
    expect(stored.get("date_mode_enabled")).toBe(false);
  });

  it("serializes concurrent saves to one document with a stable creation time", async () => {
    const repository = createProfileRepository(clients.firestore);
    const userId = newProfileUserId();
    await repository.save(userId, input);
    const first = await repository.get(userId);
    await Promise.all([
      repository.save(userId, { ...input, bio: "Một" }),
      repository.save(userId, { ...input, bio: "Hai" }),
    ]);
    const profile = await repository.get(userId);

    expect(profile?.created_at).toBe(first?.created_at);
    expect(["Một", "Hai"]).toContain(profile?.bio);
  });

  it("rejects unsafe document paths before writing", async () => {
    const repository = createProfileRepository(clients.firestore);
    await expect(repository.save("users/alice", input)).rejects.toMatchObject({
      code: "PROFILE_INPUT_INVALID",
    });
  });

  it("rejects protected fields even when passed by an unvalidated caller", async () => {
    const repository = createProfileRepository(clients.firestore);
    const userId = newProfileUserId();
    const unsafeInput = { ...input, age_verified_at: 1 };

    await expect(repository.save(userId, unsafeInput)).rejects.toMatchObject({
      code: "PROFILE_INPUT_INVALID",
    });
    expect(await repository.get(userId)).toBeNull();
  });

  it("rejects corrupt or mismatched stored profiles without exposing raw data", async () => {
    const repository = createProfileRepository(clients.firestore);
    const userId = newProfileUserId();
    await clients.firestore.doc(`profiles/${userId}`).set({
      ...input,
      user_id: "another-user",
      created_at: Timestamp.now(),
      updated_at: Timestamp.now(),
      private_value: "must-not-leak",
    });

    await expect(repository.get(userId)).rejects.toMatchObject({ code: "PROFILE_DATA_INVALID" });
    await expect(repository.save(userId, input)).rejects.toMatchObject({
      code: "PROFILE_DATA_INVALID",
    });
  });
});

describe("Firebase connections", () => {
  it("uses the Auth emulator without production credentials", async () => {
    const uid = randomUUID();

    try {
      await clients.auth.createUser({ uid });
      expect((await clients.auth.getUser(uid)).uid).toBe(uid);
    } finally {
      await clients.auth.deleteUser(uid);
    }
  });

  it("reads and writes Realtime Database with the Admin client", async () => {
    const reference = clients.database.ref(`firebase_integration/${randomUUID()}`);

    try {
      await reference.set({ state: "online" });
      expect((await reference.get()).val()).toEqual({ state: "online" });
    } finally {
      await reference.remove();
    }
  });
});

describe("default Firebase security rules", () => {
  it.each(["profiles/alice", "spark_decisions/private", "conversations/private/messages/one"])(
    "denies direct Firestore access to %s",
    async (path) => {
      const anonymous = rules.unauthenticatedContext().firestore().doc(path);
      const authenticated = rules.authenticatedContext("alice").firestore().doc(path);

      await assertFails(anonymous.get());
      await assertFails(anonymous.set({ value: "untrusted" }));
      await assertFails(authenticated.get());
      await assertFails(authenticated.set({ value: "untrusted" }));
    },
  );

  it.each(["presence/alice", "queue/alice"])(
    "denies direct Realtime Database access to %s",
    async (path) => {
      const anonymous = rules.unauthenticatedContext().database().ref(path);
      const authenticated = rules.authenticatedContext("alice").database().ref(path);

      await assertFails(anonymous.once("value"));
      await assertFails(anonymous.set({ state: "online" }));
      await assertFails(authenticated.once("value"));
      await assertFails(authenticated.set({ state: "online" }));
    },
  );
});
