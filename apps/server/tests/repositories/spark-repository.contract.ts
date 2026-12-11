import { describe, expect, it } from "vitest";
import { createSparkSession } from "../../src/domain/matching.js";
import type { SparkRepository } from "../../src/repositories/spark-repository.js";

export function runSparkRepositoryContractTests(
  suiteName: string,
  createRepository: () => Promise<SparkRepository> | SparkRepository,
): void {
  describe(suiteName, () => {
    it("creates and finds active sessions while enforcing one active Spark per user", async () => {
      const repo = await createRepository();

      const first = createSparkSession({
        id: "spark-1",
        userA: "u1",
        userB: "u2",
        dateMode: false,
        createdAt: "2026-06-01T00:00:00.000Z",
      });

      await expect(repo.create(first)).resolves.toEqual({ ok: true });
      await expect(repo.findById("spark-1")).resolves.toEqual(first);
      await expect(repo.findActiveByUserId("u1")).resolves.toEqual(first);
      await expect(repo.findActiveByUserId("u2")).resolves.toEqual(first);

      const second = createSparkSession({
        id: "spark-2",
        userA: "u2",
        userB: "u3",
        dateMode: false,
        createdAt: "2026-06-01T00:01:00.000Z",
      });

      await expect(repo.create(second)).resolves.toEqual({
        ok: false,
        reason: "SPARK_ALREADY_ACTIVE",
      });
    });

    it("ends an active session between users and clears active lookup", async () => {
      const repo = await createRepository();

      await repo.create(
        createSparkSession({
          id: "spark-1",
          userA: "u1",
          userB: "u2",
          dateMode: true,
          createdAt: "2026-06-01T00:00:00.000Z",
        }),
      );

      const ended = await repo.endActiveBetweenUsers(
        "u2",
        "u1",
        "u2",
        "blocked",
        "2026-06-01T00:02:00.000Z",
      );

      expect(ended).toMatchObject({
        id: "spark-1",
        state: "ended",
        endedBy: "u2",
        endReason: "blocked",
      });
      await expect(repo.findActiveByUserId("u1")).resolves.toBeNull();
      await expect(repo.findActiveByUserId("u2")).resolves.toBeNull();
    });
  });
}
