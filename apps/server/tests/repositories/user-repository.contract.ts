import { describe, expect, it } from "vitest";
import type { UserRecord } from "../../src/domain/user.js";
import type { UserRepository } from "../../src/repositories/user-repository.js";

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

      expect(await repo.save(user)).toEqual({ ok: true });
      expect(await repo.findById(user.id)).toEqual(user);
    });

    it("sets the first birthDate on an unverified user", async () => {
      const repo = await createRepository();
      const initial = sampleUser({ birthDate: null, displayName: null });

      await repo.save(initial);

      const verified = { ...initial, birthDate: "2001-01-20", displayName: "Lan" };

      expect(await repo.save(verified)).toEqual({ ok: true });
      expect(await repo.findById(initial.id)).toEqual(verified);
    });

    it("updates mutable fields while keeping the same birthDate", async () => {
      const repo = await createRepository();
      const verified = sampleUser({ birthDate: "2001-01-20", displayName: "Lan" });

      await repo.save(verified);

      const updated = { ...verified, displayName: "Minh Anh" };

      expect(await repo.save(updated)).toEqual({ ok: true });
      expect(await repo.findById(verified.id)).toEqual(updated);
    });

    it("refuses to replace a verified birthDate and keeps the stored record", async () => {
      const repo = await createRepository();
      const verified = sampleUser({ birthDate: "2002-05-14" });

      await repo.save(verified);

      const changed = sampleUser({ birthDate: "2001-05-14", displayName: "Other" });

      expect(await repo.save(changed)).toEqual({
        ok: false,
        reason: "BIRTH_DATE_IMMUTABLE",
      });
      expect(await repo.findById(verified.id)).toEqual(verified);
    });

    it("refuses to clear a verified birthDate", async () => {
      const repo = await createRepository();
      const verified = sampleUser({ birthDate: "2002-05-14" });

      await repo.save(verified);

      expect(await repo.save(sampleUser({ birthDate: null }))).toEqual({
        ok: false,
        reason: "BIRTH_DATE_IMMUTABLE",
      });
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
