import { describe, expect, it } from "vitest";
import type { UserRecord } from "../../src/domain/user.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { resolveEligibleUser } from "../../src/services/eligibility.js";

function makeUser(id: string, birthDate: string | null, isSuspended = false): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: id,
    birthDate,
    isSuspended,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("resolveEligibleUser", () => {
  it.each([
    {
      name: "returns null for a verified active user",
      user: makeUser("verified", "2000-01-01"),
      expected: null,
    },
    {
      name: "rejects a suspended user before checking verification",
      user: makeUser("suspended", null, true),
      expected: "ACCOUNT_SUSPENDED",
    },
    {
      name: "rejects an unverified user",
      user: makeUser("unverified", null),
      expected: "AGE_VERIFICATION_REQUIRED",
    },
  ])("$name", async ({ user, expected }) => {
    const users = createInMemoryUserRepository([user]);

    await expect(resolveEligibleUser(users, user.id)).resolves.toBe(expected);
  });

  it("rejects a missing user as unverified", async () => {
    const users = createInMemoryUserRepository();

    await expect(resolveEligibleUser(users, "missing")).resolves.toBe("AGE_VERIFICATION_REQUIRED");
  });
});
