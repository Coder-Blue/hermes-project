import { describe, expect, it } from "vitest";
import { createDefaultProfile, type UserProfile } from "../../src/domain/profile.js";
import { createUserFromPrincipal } from "../../src/domain/user.js";
import { decodeUser, encodeUser } from "../../src/repositories/firebase/user-document.js";
import { decodeProfile, encodeProfile } from "../../src/repositories/firebase/profile-document.js";

const nowIso = "2026-12-11T00:00:00.000Z";

const storedUser = {
  email: "alice@example.com",
  phone_number: null,
  sign_in_provider: "password",
  display_name: "Minh Anh",
  birth_date: "2000-01-01",
  is_suspended: false,
  created_at: nowIso,
  updated_at: nowIso,
};

const expectedUser = {
  ...createUserFromPrincipal(
    { uid: "alice", email: "alice@example.com", phoneNumber: null, signInProvider: "password" },
    nowIso,
  ),
  displayName: "Minh Anh",
  birthDate: "2000-01-01",
};

describe("Firestore document boundary", () => {
  it("shares the profile boundary for stored avatar and tag validation", () => {
    const encoded = encodeProfile(createDefaultProfile("alice", nowIso));
    expect(() =>
      decodeProfile({
        id: "alice",
        exists: true,
        data: () => ({ ...encoded, avatar_url: "javascript:invalid" }),
      }),
    ).toThrow();
    expect(() =>
      decodeProfile({ id: "alice", exists: true, data: () => ({ ...encoded, languages: [" "] }) }),
    ).toThrow();
  });

  it("shares the display-name boundary for persisted users", () => {
    expect(() => encodeUser({ ...expectedUser, displayName: "ab\u0000" })).toThrow();
    expect(() =>
      decodeUser({
        id: "alice",
        exists: true,
        data: () => ({ ...storedUser, display_name: "ab\u0000" }),
      }),
    ).toThrow();
  });

  it("uses the document key as user identity and maps the private storage contract", () => {
    expect(encodeUser(expectedUser)).toEqual(storedUser);
    expect(
      decodeUser({ id: "alice", exists: true, data: () => ({ ...storedUser, id: "forged" }) }),
    ).toEqual(expectedUser);
  });

  it("treats missing documents separately from corrupt user data", () => {
    expect(decodeUser({ id: "missing", exists: false, data: () => undefined })).toBeNull();
    expect(() =>
      decodeUser({
        id: "alice",
        exists: true,
        data: () => ({ ...storedUser, birth_date: "2026-02-30" }),
      }),
    ).toThrow("Không thể đọc dữ liệu người dùng.");
  });

  it("preserves explicit Date mode choices without leaking extra private fields", () => {
    const profile: UserProfile = {
      ...createDefaultProfile("alice", nowIso),
      bio: "Xin chào",
      avatarUrl: "https://example.com/avatar.png",
      gender: "woman",
      languages: ["vi", "en"],
      interests: ["books"],
      smoking: "non_smoker",
      dateMode: {
        enabled: true,
        matchableFields: ["languages", "ageRange"],
        preferences: {
          ageRange: { min: 20, max: 30 },
          genders: ["man"],
          languages: ["vi"],
          interests: ["books"],
          smoking: "non_smoker",
        },
      },
    };

    const encoded = encodeProfile(profile);
    expect(encoded).toMatchObject({
      avatar_url: profile.avatarUrl,
      date_mode: {
        enabled: true,
        matchable_fields: ["languages", "ageRange"],
        preferences: { age_range: { min: 20, max: 30 } },
      },
    });

    const decoded = decodeProfile({
      id: "alice",
      exists: true,
      data: () => ({
        ...encoded,
        birth_date: "private-value",
        user_id: "forged",
        compatibility_score: 99,
      }),
    });

    expect(decoded).toEqual(profile);
    expect(decoded).not.toHaveProperty("birthDate");
    expect(decoded).not.toHaveProperty("compatibility_score");
  });

  it("rejects corrupt profile ranges instead of inventing preferences", () => {
    const encoded = encodeProfile(createDefaultProfile("alice", nowIso));
    expect(decodeProfile({ id: "missing", exists: false, data: () => undefined })).toBeNull();
    expect(() =>
      decodeProfile({
        id: "alice",
        exists: true,
        data: () => ({
          ...encoded,
          date_mode: {
            ...encoded.date_mode,
            preferences: { ...encoded.date_mode.preferences, age_range: { min: 40, max: 20 } },
          },
        }),
      }),
    ).toThrow("Không thể đọc dữ liệu hồ sơ.");
  });
});
