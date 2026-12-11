import { Firestore } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createDefaultProfile } from "../../src/domain/profile.js";
import { createUserFromPrincipal } from "../../src/domain/user.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import { createFirestoreProfileRepository } from "../../src/repositories/firebase/profile-repository.js";

const db = new Firestore({
  projectId: "demo-hermes",
  host: "127.0.0.1:8080",
  ssl: false,
});

const users = createFirestoreUserRepository(db);
const profiles = createFirestoreProfileRepository(db);
const nowIso = "2026-12-11T00:00:00.000Z";

afterAll(async () => {
  await db.terminate();
});

describe("Firestore repository boundaries", () => {
  it.each(["", ".", "..", "user/other", "__reserved__", "x".repeat(129)])(
    "rejects an unsafe document id before I/O: %s",
    async (id) => {
      const getAll = vi.spyOn(db, "getAll");

      const user = createUserFromPrincipal(
        { uid: id, email: null, phoneNumber: null, signInProvider: "password" },
        nowIso,
      );

      await expect(users.findById(id)).rejects.toMatchObject({ code: "INVALID_USER_ID" });
      await expect(users.findByIds(["valid", id])).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(users.save(user)).rejects.toMatchObject({ code: "INVALID_USER_ID" });
      await expect(profiles.findByUserId(id)).rejects.toMatchObject({ code: "INVALID_USER_ID" });
      await expect(profiles.findByUserIds(["valid", id])).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(profiles.save(createDefaultProfile(id, nowIso))).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      expect(getAll).not.toHaveBeenCalled();
    },
  );

  it("returns no results for empty batches without contacting Firestore", async () => {
    const getAll = vi.spyOn(db, "getAll");
    expect(await users.findByIds([])).toEqual([]);
    expect(await profiles.findByUserIds([])).toEqual([]);
    expect(getAll).not.toHaveBeenCalled();
  });

  it("sanitizes provider failures for both repositories", async () => {
    vi.spyOn(db, "getAll").mockRejectedValue(new Error("provider-private-details"));
    await expect(users.findById("user")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(profiles.findByUserId("user")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(users.findById("user")).rejects.not.toThrow("provider-private-details");
  });

  it("rejects invalid write data without issuing a transaction", async () => {
    const transaction = vi.spyOn(db, "runTransaction");

    const user = createUserFromPrincipal(
      { uid: "alice", email: null, phoneNumber: null, signInProvider: "password" },
      nowIso,
    );

    await expect(users.save({ ...user, birthDate: "2026-02-30" })).rejects.toMatchObject({
      code: "INVALID_USER_DATA",
    });
    const profile = createDefaultProfile("alice", nowIso);
    await expect(
      profiles.save({
        ...profile,
        dateMode: {
          ...profile.dateMode,
          preferences: { ...profile.dateMode.preferences, ageRange: { min: 40, max: 20 } },
        },
      }),
    ).rejects.toMatchObject({ code: "INVALID_PROFILE_DATA" });
    expect(transaction).not.toHaveBeenCalled();
  });
});
