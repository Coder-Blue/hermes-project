import { describe, expect, it } from "vitest";
import { createDefaultProfile } from "../../src/domain/profile.js";
import type { ProfileRepository } from "../../src/repositories/profile-repository.js";

export function runProfileRepositoryContractTests(
  suiteName: string,
  createRepository: () => Promise<ProfileRepository> | ProfileRepository,
): void {
  describe(suiteName, () => {
    it("returns null when profile does not exist", async () => {
      const repo = await createRepository();

      await expect(repo.findByUserId("missing-user")).resolves.toBeNull();
    });

    it("saves and retrieves a profile by userId", async () => {
      const repo = await createRepository();

      const profile = {
        ...createDefaultProfile("user-1", "2026-01-01T00:00:00.000Z"),
        bio: "Thich ca phe va doc sach",
        gender: "woman" as const,
        languages: ["vi", "en"],
        interests: ["coffee", "books"],
        smoking: "non_smoker" as const,
        dateMode: {
          enabled: true,
          matchableFields: ["interests" as const, "ageRange" as const],
          preferences: {
            ageRange: { min: 20, max: 28 },
            genders: ["man" as const],
            languages: ["vi"],
            interests: ["coffee"],
            smoking: "non_smoker" as const,
          },
        },
      };

      await repo.save(profile);

      await expect(repo.findByUserId("user-1")).resolves.toEqual(profile);
    });

    it("loads multiple profiles in findByUserIds without duplicates", async () => {
      const repo = await createRepository();
      const p1 = createDefaultProfile("user-1", "2026-01-01T00:00:00.000Z");
      const p2 = createDefaultProfile("user-2", "2026-01-01T00:00:00.000Z");

      await repo.save(p1);
      await repo.save(p2);

      const loaded = await repo.findByUserIds(["user-1", "user-1", "missing", "user-2"]);

      expect(loaded).toEqual([p1, p2]);
    });

    it("creates a default profile when applying a patch to a missing profile", async () => {
      const repo = await createRepository();

      const applied = await repo.applyPatch(
        "user-1",
        { bio: "Xin chao", languages: ["vi", "vi", "en"] },
        "2026-01-02T00:00:00.000Z",
      );

      expect(applied).toMatchObject({
        userId: "user-1",
        bio: "Xin chao",
        languages: ["vi", "en"],
        createdAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      });
      await expect(repo.findByUserId("user-1")).resolves.toEqual(applied);
    });

    it("keeps concurrent patches to different fields", async () => {
      const repo = await createRepository();

      await repo.save(createDefaultProfile("user-1", "2026-01-01T00:00:00.000Z"));

      await Promise.all([
        repo.applyPatch("user-1", { bio: "Doc sach" }, "2026-01-02T00:00:00.000Z"),
        repo.applyPatch("user-1", { languages: ["vi"] }, "2026-01-02T00:00:01.000Z"),
        repo.applyPatch("user-1", { interests: ["coffee"] }, "2026-01-02T00:00:02.000Z"),
      ]);

      const loaded = await repo.findByUserId("user-1");

      expect(loaded).toMatchObject({
        bio: "Doc sach",
        languages: ["vi"],
        interests: ["coffee"],
      });
    });

    it("isolates stored data from external mutations", async () => {
      const repo = await createRepository();
      const profile = createDefaultProfile("user-1", "2026-01-01T00:00:00.000Z");

      await repo.save(profile);
      profile.languages.push("fr");

      const fetched = await repo.findByUserId("user-1");
      expect(fetched?.languages).toEqual([]);

      fetched?.interests.push("music");
      const refetched = await repo.findByUserId("user-1");
      expect(refetched?.interests).toEqual([]);
    });
  });
}
