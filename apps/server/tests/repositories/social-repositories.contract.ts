import { describe, expect, it } from "vitest";
import type { BlockRepository } from "../../src/repositories/block-repository.js";
import type { ConversationRepository } from "../../src/repositories/conversation-repository.js";
import type { FriendshipRepository } from "../../src/repositories/friendship-repository.js";
import type { ReportRepository } from "../../src/repositories/report-repository.js";

export function runSocialRepositoriesContractTests(
  suiteName: string,
  createRepositories: () => {
    friendships: FriendshipRepository;
    blocks: BlockRepository;
    conversations: ConversationRepository;
    reports: ReportRepository;
  },
): void {
  describe(suiteName, () => {
    it("creates at most one canonical friendship and conversation for a pair", async () => {
      const { friendships, conversations } = createRepositories();

      const [first, second] = await Promise.all([
        friendships.createIfAbsent({
          id: "u1:u2",
          userLow: "u2",
          userHigh: "u1",
          createdAt: "2026-06-01T00:00:00.000Z",
          removedAt: null,
        }),
        friendships.createIfAbsent({
          id: "u1:u2",
          userLow: "u1",
          userHigh: "u2",
          createdAt: "2026-06-01T00:00:01.000Z",
          removedAt: null,
        }),
      ]);

      expect([first.created, second.created].filter(Boolean)).toHaveLength(1);
      await expect(friendships.findByUsers("u1", "u2")).resolves.toMatchObject({
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
      });

      await expect(conversations.findById("conv_u1:u2")).resolves.toBeNull();
      await expect(conversations.findByFriendshipId("u1:u2")).resolves.toBeNull();

      const convFirst = await conversations.createIfAbsent({
        id: "conv_u1:u2",
        friendshipId: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T00:00:00.000Z",
        lastMessageAt: null,
      });

      const convSecond = await conversations.createIfAbsent({
        id: "conv_u1:u2",
        friendshipId: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T00:00:02.000Z",
        lastMessageAt: null,
      });

      expect(convFirst.created).toBe(true);
      expect(convSecond.created).toBe(false);
      await expect(conversations.findById("conv_u1:u2")).resolves.toMatchObject({
        id: "conv_u1:u2",
      });
      await expect(conversations.findByFriendshipId("u1:u2")).resolves.toMatchObject({
        id: "conv_u1:u2",
      });
      await expect(conversations.listByUserId("u2")).resolves.toHaveLength(1);

      await conversations.touchLastMessage("conv_u1:u2", "2026-06-01T00:05:00.000Z");
      await conversations.touchLastMessage("conv_u1:u2", "2026-06-01T00:03:00.000Z");
      await expect(conversations.findById("conv_u1:u2")).resolves.toMatchObject({
        lastMessageAt: "2026-06-01T00:05:00.000Z",
      });
    });

    it("enforces bidirectional block checks, supports unblock, and stores reports", async () => {
      const { blocks, reports } = createRepositories();

      const firstBlock = await blocks.block({
        blockerId: "u1",
        blockedId: "u2",
        createdAt: "2026-06-01T00:00:00.000Z",
      });

      const doubleBlock = await blocks.block({
        blockerId: "u1",
        blockedId: "u2",
        createdAt: "2026-06-01T00:01:00.000Z",
      });

      expect(firstBlock.created).toBe(true);
      expect(doubleBlock.created).toBe(false);
      await expect(blocks.listBlockedByUser("u1")).resolves.toHaveLength(1);
      await expect(blocks.isBlocked("u1", "u2")).resolves.toBe(true);
      await expect(blocks.isBlocked("u2", "u1")).resolves.toBe(true);

      await expect(blocks.unblock("u1", "u2")).resolves.toBe(true);
      await expect(blocks.unblock("u1", "u2")).resolves.toBe(false);
      await expect(blocks.isBlocked("u1", "u2")).resolves.toBe(false);

      await expect(reports.findById("rep-1")).resolves.toBeNull();

      await reports.create({
        id: "rep-1",
        reporterId: "u1",
        reportedUserId: "u2",
        sparkId: null,
        category: "harassment",
        description: "Inappropriate language",
        status: "open",
        createdAt: "2026-06-01T00:02:00.000Z",
      });

      await expect(reports.findById("rep-1")).resolves.toMatchObject({ id: "rep-1" });
      await expect(reports.listByReporterId("u1")).resolves.toHaveLength(1);
    });

    it("resolves blocked peers in both directions with one batch call", async () => {
      const { blocks } = createRepositories();

      await blocks.block({
        blockerId: "u1",
        blockedId: "u2",
        createdAt: "2026-06-01T00:00:00.000Z",
      });
      await blocks.block({
        blockerId: "u3",
        blockedId: "u1",
        createdAt: "2026-06-01T00:01:00.000Z",
      });

      await expect(blocks.blockedPeerIds("u1", ["u2", "u3", "u4", "u2"])).resolves.toEqual([
        "u2",
        "u3",
      ]);
      await expect(blocks.blockedPeerIds("u4", ["u1", "u2"])).resolves.toEqual([]);
    });
  });
}
