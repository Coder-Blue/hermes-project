import { describe, expect, it } from "vitest";
import type { UserRecord } from "../domain/user.js";
import type { UserRepository } from "./user-repository.js";

function sampleUser(overrides: Partial<UserRecord> = {}): UserRecord {
  return {
    id: "user-1",
    email: "alice@example.com",
    phoneNumber: null,
    signInProvider: "password",
    displayName: "Minh Anh",
    birthDate: "2002-05-14",
    isSuspended: false,
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
    ...overrides,
  };
}

export function runUserRepositoryContractTests(
  suiteName: string,
  createRepository: () => Promise<UserRepository> | UserRepository,
): void {
  describe(`${suiteName} contract`, () => {
    it("returns null for an unknown user id", async () => {
      const repo = await createRepository();

      expect(await repo.findById("missing")).toBeNull();
    });

    it("saves and retrieves a user including private birthDate", async () => {
      const repo = await createRepository();
      const user = sampleUser();

      await repo.save(user);

      expect(await repo.findById(user.id)).toEqual(user);
    });

    it("updates an existing user on subsequent save", async () => {
      const repo = await createRepository();
      const initial = sampleUser({ birthDate: null, displayName: null });

      await repo.save(initial);
      const updated = { ...initial, birthDate: "2001-01-20", displayName: "Lan" };
      await repo.save(updated);

      expect(await repo.findById(initial.id)).toEqual(updated);
    });

    it("finds multiple users by ids and ignores missing or duplicate ids", async () => {
      const repo = await createRepository();
      const alice = sampleUser({ id: "alice" });
      const bob = sampleUser({ id: "bob", email: "bob@example.com" });

      await repo.save(alice);
      await repo.save(bob);

      const found = await repo.findByIds(["alice", "missing", "alice", "bob"]);

      expect(found).toEqual([alice, bob]);
      expect(await repo.findByIds([])).toEqual([]);
    });
  });
}
