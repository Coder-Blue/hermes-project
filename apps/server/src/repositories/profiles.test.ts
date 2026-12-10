import { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import { describe, expect, it } from "vitest";

import { createProfileRepository, profileInputSchema, userIdSchema } from "./profiles.js";

const validProfile = {
  display_name: "  Minh Anh  ",
  bio: "Xin chào",
  languages: ["vi"],
  interests: ["Âm nhạc"],
};

describe("profile input", () => {
  it("normalizes editable profile fields", () => {
    expect(v.parse(profileInputSchema, validProfile)).toEqual({
      ...validProfile,
      display_name: "Minh Anh",
    });
  });

  it.each([
    { display_name: " " },
    { display_name: "a".repeat(81) },
    { bio: "a".repeat(501) },
    { languages: [] },
    { languages: Array.from({ length: 11 }, () => "vi") },
    { languages: [""] },
    { interests: Array.from({ length: 21 }, () => "tag") },
    { interests: ["a".repeat(41)] },
    { user_id: "another-user" },
    { age_verified_at: 1 },
    { status: "active" },
    { date_preferences: {} },
    { created_at: 1 },
  ])("rejects invalid content and protected fields %#", (overrides) => {
    expect(v.safeParse(profileInputSchema, { ...validProfile, ...overrides }).success).toBe(false);
  });
});

describe("profile document id", () => {
  it.each(["", ".", "..", "users/alice", "__reserved__", "a\u0000b", "a".repeat(129)])(
    "rejects an unsafe user id %#",
    (userId) => {
      expect(v.safeParse(userIdSchema, userId).success).toBe(false);
    },
  );

  it("accepts a Firebase user id", () => {
    expect(v.safeParse(userIdSchema, "user-123_abc").success).toBe(true);
  });
});

class UnavailableFirestore extends Firestore {
  override getAll(): ReturnType<Firestore["getAll"]> {
    return Promise.reject(new Error("private-provider-error"));
  }

  override runTransaction<T>(): Promise<T> {
    return Promise.reject(new Error("private-provider-error"));
  }
}

describe("profile infrastructure errors", () => {
  it("maps read and write failures to safe errors", async () => {
    const firestore = new UnavailableFirestore({ projectId: "demo-hermes" });
    const repository = createProfileRepository(firestore);

    try {
      const expected = {
        code: "FIREBASE_UNAVAILABLE",
        message: "Hiện không thể kết nối dữ liệu. Vui lòng thử lại sau.",
      };

      await expect(repository.get("alice")).rejects.toMatchObject(expected);
      await expect(repository.save("alice", validProfile)).rejects.toMatchObject(expected);
    } finally {
      await firestore.terminate();
    }
  });
});
