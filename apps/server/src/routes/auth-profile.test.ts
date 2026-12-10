import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import type { Clock } from "../domain/age-gate.js";
import type { AuthPrincipal, TokenVerifier } from "../middleware/auth.js";
import { createInMemoryProfileRepository } from "../repositories/profile-repository.js";
import { createInMemoryUserRepository } from "../repositories/user-repository.js";

function createTestContext() {
  const fixedClock: Clock = {
    nowIso: () => "2026-12-10T07:00:00.000Z",
    todayUtc: () => ({ year: 2026, month: 12, day: 10 }),
  };

  const validPrincipal: AuthPrincipal = {
    uid: "user-123",
    email: "alice@example.com",
    phoneNumber: null,
    signInProvider: "password",
  };

  const tokenVerifier: TokenVerifier = {
    async verifyIdToken(token: string) {
      return token === "valid-token" ? validPrincipal : null;
    },
  };

  const userRepository = createInMemoryUserRepository();
  const profileRepository = createInMemoryProfileRepository();

  const app = createApp({
    clock: fixedClock,
    tokenVerifier,
    userRepository,
    profileRepository,
  });

  return { app };
}

describe("auth and profile routes", () => {
  it("rejects missing or invalid bearer tokens", async () => {
    const { app } = createTestContext();

    const missing = await app.request("/api/v1/auth/session");
    expect(missing.status).toBe(401);

    const invalid = await app.request("/api/v1/auth/session", {
      headers: { Authorization: "Bearer bad-token" },
    });

    expect(invalid.status).toBe(401);
  });

  it("returns 503 when auth is not configured", async () => {
    const app = createApp({ tokenVerifier: null });

    const response = await app.request("/api/v1/auth/session", {
      headers: { Authorization: "Bearer any-token" },
    });

    expect(response.status).toBe(503);
  });

  it("bootstraps pending session, enforces 18+ age gate, and manages profile", async () => {
    const { app } = createTestContext();
    const authHeader = { Authorization: "Bearer valid-token" };

    const sessionRes = await app.request("/api/v1/auth/session", {
      headers: authHeader,
    });

    expect(sessionRes.status).toBe(200);
    const sessionBody = await sessionRes.json();
    expect(sessionBody.needsAgeVerification).toBe(true);
    expect(sessionBody.user.status).toBe("pending_age");

    const blockedProfileRes = await app.request("/api/v1/profile", {
      headers: authHeader,
    });

    expect(blockedProfileRes.status).toBe(403);

    const underageRes = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({ dateOfBirth: "2010-01-01" }),
    });

    expect(underageRes.status).toBe(403);

    const verifyRes = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({
        dateOfBirth: "2002-05-15",
        displayName: "Minh Anh",
      }),
    });

    expect(verifyRes.status).toBe(200);
    const verifyBody = await verifyRes.json();
    expect(verifyBody.user.status).toBe("active");
    expect(verifyBody.profile.displayName).toBe("Minh Anh");

    const patchRes = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers: { ...authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({
        bio: "Thích cà phê và âm nhạc",
        interests: ["music", "coffee"],
        gender: "female",
        dateModeEnabled: true,
        matchableFields: ["interests", "languages"],
        datePreferences: {
          minAge: 20,
          maxAge: 30,
          preferredLanguages: ["vi", "en"],
        },
      }),
    });

    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.profile.dateModeEnabled).toBe(true);
    expect(patchBody.profile.interests).toEqual(["music", "coffee"]);
    expect(patchBody.profile.datePreferences.minAge).toBe(20);

    const invalidRangeRes = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers: { ...authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({
        datePreferences: {
          minAge: 35,
          maxAge: 25,
        },
      }),
    });

    expect(invalidRangeRes.status).toBe(400);
  });
});
