import { describe, expect, it } from "vitest";
import {
  createInMemoryUserRepository,
  type UserRepository,
} from "../../src/repositories/user-repository.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

const FIXED_NOW = new Date("2026-12-10T00:00:00.000Z");

function createReadBarrierRepository(base: UserRepository): UserRepository {
  let readCount = 0;
  let releaseReads: (() => void) | undefined;

  const bothReads = new Promise<void>((resolve) => {
    releaseReads = resolve;
  });

  return {
    findById: async (id) => {
      const user = await base.findById(id);
      readCount += 1;

      if (readCount === 2) {
        releaseReads?.();
      }

      await bothReads;

      return user;
    },
    findByIds: (ids) => base.findByIds(ids),
    save: (user) => base.save(user),
  };
}

describe("auth routes", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await createTestApp().request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Minh Anh" }),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("rejects suspended accounts on session and verify-age", async () => {
    const userRepository = createInMemoryUserRepository([
      {
        id: "alice",
        email: null,
        phoneNumber: null,
        signInProvider: "dev",
        displayName: "Alice",
        birthDate: "2000-01-01",
        isSuspended: true,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ]);

    const app = createTestApp({ userRepository, clock: () => FIXED_NOW });

    const sessionRes = await app.request("/api/v1/auth/session", {
      headers: authHeaders("dev-alice"),
    });

    const verifyRes = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeaders("dev-alice"), "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Alice" }),
    });

    expect(sessionRes.status).toBe(403);
    expect(await sessionRes.json()).toMatchObject({ error: { code: "ACCOUNT_SUSPENDED" } });
    expect(verifyRes.status).toBe(403);
    expect(await verifyRes.json()).toMatchObject({ error: { code: "ACCOUNT_SUSPENDED" } });
  });

  it("verifies an adult user and never returns birthDate", async () => {
    const app = createTestApp({ clock: () => FIXED_NOW });

    const response = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeaders("dev-alice"), "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2008-12-10", displayName: "  Minh Anh  " }),
    });

    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      user: {
        id: "alice",
        displayName: "Minh Anh",
        isAgeVerified: true,
        isSuspended: false,
      },
      needsAgeVerification: false,
    });
    expect(JSON.stringify(body)).not.toContain("birthDate");
    expect(JSON.stringify(body)).not.toContain("2008-12-10");
  });

  it("treats repeating the same birthDate as an idempotent update", async () => {
    const app = createTestApp({ clock: () => FIXED_NOW });
    const headers = { ...authHeaders("dev-alice"), "Content-Type": "application/json" };

    await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2002-05-14", displayName: "Minh Anh" }),
    });

    const retry = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2002-05-14", displayName: "Minh Anh Updated" }),
    });

    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({
      user: { displayName: "Minh Anh Updated", isAgeVerified: true },
      needsAgeVerification: false,
    });
  });

  it("rejects a second different birthDate with DATE_OF_BIRTH_IMMUTABLE", async () => {
    const app = createTestApp({ clock: () => FIXED_NOW });
    const headers = { ...authHeaders("dev-alice"), "Content-Type": "application/json" };

    await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2002-05-14", displayName: "Minh Anh" }),
    });

    const changed = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2001-05-14", displayName: "Minh Anh" }),
    });

    expect(changed.status).toBe(409);
    expect(await changed.json()).toMatchObject({ error: { code: "DATE_OF_BIRTH_IMMUTABLE" } });
  });

  it("rejects underage users", async () => {
    const app = createTestApp({ clock: () => FIXED_NOW });

    const response = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: { ...authHeaders("dev-bob"), "Content-Type": "application/json" },
      body: JSON.stringify({ birthDate: "2008-12-11", displayName: "Bao" }),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "UNDERAGE" } });
  });

  it("returns needsAgeVerification false for an existing verified user", async () => {
    const userRepository = createInMemoryUserRepository([
      {
        id: "alice",
        email: null,
        phoneNumber: null,
        signInProvider: "dev",
        displayName: "Alice",
        birthDate: "2000-01-01",
        isSuspended: false,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ]);

    const response = await createTestApp({ userRepository, clock: () => FIXED_NOW }).request(
      "/api/v1/auth/session",
      { headers: authHeaders("dev-alice") },
    );

    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      user: { id: "alice", isAgeVerified: true },
      needsAgeVerification: false,
    });
    expect(JSON.stringify(body)).not.toContain("2000-01-01");
  });

  it("accepts only one of two concurrent different birthDates", async () => {
    const base = createInMemoryUserRepository();

    const app = createTestApp({
      userRepository: createReadBarrierRepository(base),
      clock: () => FIXED_NOW,
    });

    const headers = { ...authHeaders("dev-alice"), "Content-Type": "application/json" };

    const first = app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2002-05-14", displayName: "Minh Anh" }),
    });

    const second = app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2001-05-14", displayName: "Minh Anh" }),
    });

    const [firstResponse, secondResponse] = await Promise.all([first, second]);
    const statuses = [firstResponse.status, secondResponse.status].toSorted((a, b) => a - b);

    expect(statuses).toEqual([200, 409]);

    const firstWon = firstResponse.status === 200;
    const loser = firstWon ? secondResponse : firstResponse;
    const stored = await base.findById("alice");

    expect(await loser.json()).toMatchObject({ error: { code: "DATE_OF_BIRTH_IMMUTABLE" } });
    expect(stored?.birthDate).toBe(firstWon ? "2002-05-14" : "2001-05-14");
  });

  it.each(["Bao\u0000An", "Bao\u202EAn", `Bao${String.fromCharCode(0xd800)}An`])(
    "rejects unsafe display name %j",
    async (displayName) => {
      const app = createTestApp({ clock: () => FIXED_NOW });

      const response = await app.request("/api/v1/auth/verify-age", {
        method: "POST",
        headers: { ...authHeaders("dev-bob"), "Content-Type": "application/json" },
        body: JSON.stringify({ birthDate: "2000-01-01", displayName }),
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    },
  );

  it("rejects malformed, non-existent, future, and unknown fields", async () => {
    const app = createTestApp({ clock: () => FIXED_NOW });
    const headers = { ...authHeaders("dev-bob"), "Content-Type": "application/json" };

    const invalidDate = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2026-02-30", displayName: "Bao" }),
    });

    const futureDate = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2026-12-11", displayName: "Bao" }),
    });

    const extraField = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers,
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Bao", isAdmin: true }),
    });

    expect(invalidDate.status).toBe(400);
    expect(await invalidDate.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    expect(futureDate.status).toBe(400);
    expect(await futureDate.json()).toMatchObject({ error: { code: "INVALID_BIRTH_DATE" } });
    expect(extraField.status).toBe(400);
    expect(await extraField.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  });
});
