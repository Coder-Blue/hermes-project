import { describe, expect, it } from "vitest";
import type { UserRecord } from "../../src/domain/user.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

function makeUser(overrides: Partial<UserRecord> = {}): UserRecord {
  return {
    id: "user-1",
    email: "user1@example.com",
    phoneNumber: null,
    signInProvider: "password",
    displayName: "Minh",
    birthDate: "2000-05-10",
    isSuspended: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

async function readJson<T>(res: Response): Promise<T> {
  // SAFETY: Test endpoints return JSON payloads matching the expected response shape.
  return (await res.json()) as T;
}

describe("profile routes", () => {
  it("rejects unauthenticated requests", async () => {
    const app = createTestApp({ userRepository: createInMemoryUserRepository([makeUser()]) });
    const res = await app.request("/api/v1/profile");

    expect(res.status).toBe(401);
  });

  it("rejects users who have not completed age verification", async () => {
    const app = createTestApp({
      userRepository: createInMemoryUserRepository([makeUser({ birthDate: null })]),
    });

    const res = await app.request("/api/v1/profile", { headers: authHeaders("dev-user-1") });

    expect(res.status).toBe(403);
    const body = await readJson<{ error: { code: string } }>(res);
    expect(body.error.code).toBe("AGE_VERIFICATION_REQUIRED");
  });

  it("rejects suspended accounts on GET and PATCH", async () => {
    const app = createTestApp({
      userRepository: createInMemoryUserRepository([makeUser({ isSuspended: true })]),
    });

    const headers = { ...authHeaders("dev-user-1"), "Content-Type": "application/json" };

    const getRes = await app.request("/api/v1/profile", { headers });
    expect(getRes.status).toBe(403);

    const patchRes = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ bio: "Xin chao" }),
    });

    expect(patchRes.status).toBe(403);
  });

  it("persists the default profile so repeated reads are stable", async () => {
    let now = new Date("2026-01-01T00:00:00.000Z");

    const app = createTestApp({
      userRepository: createInMemoryUserRepository([makeUser()]),
      clock: () => now,
    });

    const headers = authHeaders("dev-user-1");

    const first = await app.request("/api/v1/profile", { headers });

    const firstBody = await readJson<{
      profile: { createdAt: string; updatedAt: string };
    }>(first);

    now = new Date("2026-01-02T00:00:00.000Z");

    const second = await app.request("/api/v1/profile", { headers });

    const secondBody = await readJson<{
      profile: { createdAt: string; updatedAt: string };
    }>(second);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(secondBody.profile.createdAt).toBe(firstBody.profile.createdAt);
    expect(secondBody.profile.updatedAt).toBe(firstBody.profile.updatedAt);
  });

  it("returns default profile with Date mode off and supports partial updates and empty values", async () => {
    const app = createTestApp({ userRepository: createInMemoryUserRepository([makeUser()]) });
    const headers = { ...authHeaders("dev-user-1"), "Content-Type": "application/json" };

    const initialRes = await app.request("/api/v1/profile", { headers });
    expect(initialRes.status).toBe(200);

    const initialBody = await readJson<{
      profile: { dateMode: { enabled: boolean }; bio: string | null };
    }>(initialRes);

    expect(initialBody.profile.dateMode.enabled).toBe(false);
    expect(initialBody.profile.bio).toBeNull();

    const updateRes = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        bio: "Thich am nhac",
        gender: "woman",
        languages: ["vi", "en"],
        interests: ["nhac", "ca phe"],
        smoking: "non_smoker",
        dateMode: {
          enabled: true,
          matchableFields: ["interests", "gender", "languages", "ageRange", "smoking"],
          preferences: {
            ageRange: { min: 21, max: 30 },
            genders: ["man"],
            languages: ["vi"],
            interests: ["ca phe"],
            smoking: "non_smoker",
          },
        },
      }),
    });

    expect(updateRes.status).toBe(200);

    const clearRes = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        bio: "",
        interests: [],
        dateMode: {
          preferences: {
            ageRange: null,
          },
        },
      }),
    });

    expect(clearRes.status).toBe(200);

    const clearedBody = await readJson<{
      profile: {
        bio: string | null;
        interests: string[];
        languages: string[];
        dateMode: { enabled: boolean; preferences: { ageRange: unknown; smoking: string | null } };
      };
    }>(clearRes);

    expect(clearedBody.profile.bio).toBeNull();
    expect(clearedBody.profile.interests).toEqual([]);
    expect(clearedBody.profile.languages).toEqual(["vi", "en"]);
    expect(clearedBody.profile.dateMode.enabled).toBe(true);
    expect(clearedBody.profile.dateMode.preferences.ageRange).toBeNull();
    expect(clearedBody.profile.dateMode.preferences.smoking).toBe("non_smoker");
    expect("compatibilityScore" in clearedBody.profile).toBe(false);
  });

  it("rejects invalid ageRange pairs and unknown fields", async () => {
    const app = createTestApp({ userRepository: createInMemoryUserRepository([makeUser()]) });
    const headers = { ...authHeaders("dev-user-1"), "Content-Type": "application/json" };

    const underageRange = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ dateMode: { preferences: { ageRange: { min: 17, max: 25 } } } }),
    });

    expect(underageRange.status).toBe(400);

    const invertedRange = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ dateMode: { preferences: { ageRange: { min: 30, max: 25 } } } }),
    });

    expect(invertedRange.status).toBe(400);

    const halfRange = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ dateMode: { preferences: { ageRange: { min: 20 } } } }),
    });

    expect(halfRange.status).toBe(400);

    const unknownTop = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ compatibilityScore: 99 }),
    });

    expect(unknownTop.status).toBe(400);

    const unknownNested = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ dateMode: { zodiacSign: "aries" } }),
    });

    expect(unknownNested.status).toBe(400);
  });
});
