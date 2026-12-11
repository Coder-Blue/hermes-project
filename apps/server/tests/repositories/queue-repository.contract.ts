import { describe, expect, it } from "vitest";
import type { QueueEntry, UserPresence } from "../../src/domain/matching.js";
import type { QueueRepository } from "../../src/repositories/queue-repository.js";

export function runQueueRepositoryContractTests(
  suiteName: string,
  createRepository: () => Promise<QueueRepository> | QueueRepository,
): void {
  describe(suiteName, () => {
    it("enqueues and lists waiting entries in joinedAt order", async () => {
      const repo = await createRepository();

      const late: QueueEntry = {
        userId: "user-2",
        joinedAt: "2026-01-01T00:00:02.000Z",
        dateMode: false,
      };

      const early: QueueEntry = {
        userId: "user-1",
        joinedAt: "2026-01-01T00:00:01.000Z",
        dateMode: true,
      };

      await repo.enqueue(late);
      await repo.enqueue(early);

      await expect(repo.listWaiting()).resolves.toEqual([early, late]);
      await expect(repo.listWaiting({ dateMode: true })).resolves.toEqual([early]);
      await expect(repo.listWaiting({ dateMode: false })).resolves.toEqual([late]);
    });

    it("dequeues an existing entry and returns false when missing", async () => {
      const repo = await createRepository();

      await repo.enqueue({
        userId: "user-1",
        joinedAt: "2026-01-01T00:00:00.000Z",
        dateMode: false,
      });

      await expect(repo.dequeue("user-1")).resolves.toBe(true);
      await expect(repo.dequeue("user-1")).resolves.toBe(false);
      await expect(repo.listWaiting()).resolves.toEqual([]);
    });

    it("claims an entry atomically for at most one concurrent caller", async () => {
      const repo = await createRepository();

      await repo.enqueue({
        userId: "target-user",
        joinedAt: "2026-01-01T00:00:00.000Z",
        dateMode: false,
      });

      const outcomes = await Promise.all([
        repo.claim("target-user"),
        repo.claim("target-user"),
        repo.claim("target-user"),
      ]);

      expect(outcomes.filter((won) => won)).toHaveLength(1);
      await expect(repo.listWaiting()).resolves.toEqual([]);
    });

    it("stores and retrieves user presence", async () => {
      const repo = await createRepository();

      await expect(repo.getPresence("user-1")).resolves.toBeNull();

      const presence: UserPresence = {
        userId: "user-1",
        online: true,
        updatedAt: "2026-01-01T00:00:00.000Z",
        expiresAt: "2026-01-01T00:01:00.000Z",
      };

      await repo.setPresence(presence);

      await expect(repo.getPresence("user-1")).resolves.toEqual(presence);
    });
  });
}
