import { describe, expect, it } from "vitest";
import type { DecisionRepository } from "../../src/repositories/decision-repository.js";

export function runDecisionRepositoryContractTests(
  suiteName: string,
  createRepository: () => Promise<DecisionRepository> | DecisionRepository,
): void {
  describe(suiteName, () => {
    it("stores one decision per user per spark, allows identical retry, and rejects conflicting choice", async () => {
      const repo = await createRepository();

      await expect(repo.findBySparkAndUser("spark-1", "u1")).resolves.toBeNull();

      const first = await repo.saveOnce({
        sparkId: "spark-1",
        userId: "u1",
        decision: "accept",
        decidedAt: "2026-06-01T00:05:00.000Z",
      });

      expect(first.ok).toBe(true);
      await expect(repo.findBySparkAndUser("spark-1", "u1")).resolves.toMatchObject({
        sparkId: "spark-1",
        userId: "u1",
        decision: "accept",
      });

      const sameRetry = await repo.saveOnce({
        sparkId: "spark-1",
        userId: "u1",
        decision: "accept",
        decidedAt: "2026-06-01T00:05:10.000Z",
      });

      expect(sameRetry.ok).toBe(true);

      const conflict = await repo.saveOnce({
        sparkId: "spark-1",
        userId: "u1",
        decision: "decline",
        decidedAt: "2026-06-01T00:05:20.000Z",
      });

      expect(conflict.ok).toBe(false);
      await expect(repo.listBySparkId("spark-1")).resolves.toHaveLength(1);
    });
  });
}
