import { describe, expect, it } from "vitest";
import type { AuthPrincipal } from "../../src/domain/auth.js";
import { type UserRecord, toPublicUser } from "../../src/domain/user.js";
import type { UserRepository } from "../../src/repositories/user-repository.js";
import { createAuthService } from "../../src/services/auth-service.js";

const FIXED_NOW = new Date("2026-12-10T00:00:00.000Z");

const principal: AuthPrincipal = {
  uid: "alice",
  email: null,
  phoneNumber: null,
  signInProvider: "dev",
};

const verifiedUser: UserRecord = {
  id: "alice",
  email: null,
  phoneNumber: null,
  signInProvider: "dev",
  displayName: "Alice",
  birthDate: "2002-05-14",
  isSuspended: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

function createRepository(overrides: Partial<UserRepository>): UserRepository {
  return {
    async findById() {
      return null;
    },
    async findByIds() {
      return [];
    },
    async save() {
      return { ok: true };
    },
    ...overrides,
  };
}

describe("auth service birth date conflicts", () => {
  it("returns the concurrently verified user when session creation conflicts", async () => {
    let reads = 0;

    const users = createRepository({
      async findById() {
        reads += 1;

        return reads === 1 ? null : verifiedUser;
      },
      async save() {
        return { ok: false, reason: "BIRTH_DATE_IMMUTABLE" };
      },
    });

    const service = createAuthService({ users, clock: () => FIXED_NOW });

    expect(await service.getSession(principal)).toEqual({
      ok: true,
      user: toPublicUser(verifiedUser),
      needsAgeVerification: false,
    });
  });

  it("returns ACCOUNT_SUSPENDED when the concurrent record is suspended", async () => {
    let reads = 0;

    const users = createRepository({
      async findById() {
        reads += 1;

        return reads === 1 ? null : { ...verifiedUser, isSuspended: true };
      },
      async save() {
        return { ok: false, reason: "BIRTH_DATE_IMMUTABLE" };
      },
    });

    const service = createAuthService({ users, clock: () => FIXED_NOW });

    expect(await service.getSession(principal)).toEqual({
      ok: false,
      reason: "ACCOUNT_SUSPENDED",
    });
  });

  it("fails when a conflict leaves no user to return", async () => {
    const users = createRepository({
      async save() {
        return { ok: false, reason: "BIRTH_DATE_IMMUTABLE" };
      },
    });

    const service = createAuthService({ users, clock: () => FIXED_NOW });

    await expect(service.getSession(principal)).rejects.toThrow(
      "User disappeared after a birth date conflict.",
    );
  });

  it("reports a conflict when a same-date update loses the race", async () => {
    const users = createRepository({
      async findById() {
        return verifiedUser;
      },
      async save() {
        return { ok: false, reason: "BIRTH_DATE_IMMUTABLE" };
      },
    });

    const service = createAuthService({ users, clock: () => FIXED_NOW });

    expect(
      await service.verifyAge(principal, {
        birthDate: "2002-05-14",
        displayName: "Minh Anh Updated",
      }),
    ).toEqual({ ok: false, reason: "DATE_OF_BIRTH_IMMUTABLE" });
  });
});
