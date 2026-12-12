import { describe, expect, it } from "vitest";
import { decodeMessageCursor } from "../../src/domain/conversation.js";
import type { MessageRepository } from "../../src/repositories/message-repository.js";
import type { MessageRecord } from "../../src/types/domain.js";

export function runMessageRepositoryContractTests(
  suiteName: string,
  createRepository: () => MessageRepository,
): void {
  describe(suiteName, () => {
    it("paginates stably across equal timestamps using (sentAt, messageId)", async () => {
      const repo = createRepository();

      const messages: MessageRecord[] = [
        {
          id: "m1",
          conversationId: "conv_u1:u2",
          senderId: "u1",
          body: "first",
          sentAt: "2026-06-01T10:00:01.000Z",
          deliveredAt: null,
          readAt: null,
        },
        {
          id: "m2",
          conversationId: "conv_u1:u2",
          senderId: "u2",
          body: "tie-low",
          sentAt: "2026-06-01T10:00:02.000Z",
          deliveredAt: null,
          readAt: null,
        },
        {
          id: "m3",
          conversationId: "conv_u1:u2",
          senderId: "u1",
          body: "tie-high",
          sentAt: "2026-06-01T10:00:02.000Z",
          deliveredAt: null,
          readAt: null,
        },
        {
          id: "m4",
          conversationId: "conv_u1:u2",
          senderId: "u2",
          body: "latest",
          sentAt: "2026-06-01T10:00:03.000Z",
          deliveredAt: null,
          readAt: null,
        },
        {
          id: "other-msg",
          conversationId: "conv_u1:u3",
          senderId: "u3",
          body: "isolated",
          sentAt: "2026-06-01T10:00:04.000Z",
          deliveredAt: null,
          readAt: null,
        },
      ];

      for (const message of messages) {
        await repo.create(message);
      }

      const page1 = await repo.listByConversation({
        conversationId: "conv_u1:u2",
        limit: 2,
      });

      expect(page1.items.map((item) => item.id)).toEqual(["m4", "m3"]);
      expect(page1.nextCursor).not.toBeNull();

      const cursor1 = decodeMessageCursor(page1.nextCursor ?? "");
      expect(cursor1).toEqual({
        sentAt: "2026-06-01T10:00:02.000Z",
        messageId: "m3",
      });

      const page2 = await repo.listByConversation({
        conversationId: "conv_u1:u2",
        limit: 2,
        cursor: cursor1 ?? undefined,
      });

      expect(page2.items.map((item) => item.id)).toEqual(["m2", "m1"]);
      expect(page2.nextCursor).toBeNull();
    });

    it("updates delivery and read receipts only for recipient messages and preserves earliest timestamps", async () => {
      const repo = createRepository();

      await repo.create({
        id: "m1",
        conversationId: "conv_u1:u2",
        senderId: "u1",
        body: "hello",
        sentAt: "2026-06-01T10:00:01.000Z",
        deliveredAt: null,
        readAt: null,
      });

      await repo.create({
        id: "m2",
        conversationId: "conv_u1:u2",
        senderId: "u2",
        body: "reply",
        sentAt: "2026-06-01T10:00:02.000Z",
        deliveredAt: null,
        readAt: null,
      });

      const delivered = await repo.markDelivered(
        "conv_u1:u2",
        ["m1", "m2"],
        "u2",
        "2026-06-01T10:00:05.000Z",
      );

      expect(delivered.changedIds).toEqual(["m1"]);
      expect(delivered.messages).toMatchObject([
        {
          id: "m1",
          deliveredAt: "2026-06-01T10:00:05.000Z",
          readAt: null,
        },
      ]);

      const read = await repo.markRead("conv_u1:u2", ["m1"], "u2", "2026-06-01T10:00:10.000Z");

      expect(read.changedIds).toEqual(["m1"]);
      expect(read.messages).toMatchObject([
        {
          id: "m1",
          deliveredAt: "2026-06-01T10:00:05.000Z",
          readAt: "2026-06-01T10:00:10.000Z",
        },
      ]);

      const duplicateRead = await repo.markRead(
        "conv_u1:u2",
        ["m1"],
        "u2",
        "2026-06-01T10:00:20.000Z",
      );

      expect(duplicateRead.changedIds).toEqual([]);
      await expect(repo.findById("conv_u1:u2", "m1")).resolves.toMatchObject({
        deliveredAt: "2026-06-01T10:00:05.000Z",
        readAt: "2026-06-01T10:00:10.000Z",
      });
    });

    it("keeps the first delivery timestamp and ignores duplicate creates and unknown ids", async () => {
      const repo = createRepository();

      await repo.create({
        id: "m1",
        conversationId: "conv_u1:u2",
        senderId: "u1",
        body: "hello",
        sentAt: "2026-06-01T10:00:01.000Z",
        deliveredAt: null,
        readAt: null,
      });

      await repo.create({
        id: "m1",
        conversationId: "conv_u1:u2",
        senderId: "u1",
        body: "replaced",
        sentAt: "2026-06-01T10:00:01.000Z",
        deliveredAt: null,
        readAt: null,
      });

      await expect(repo.findById("conv_u1:u2", "m1")).resolves.toMatchObject({
        body: "hello",
      });
      await expect(repo.findById("conv_u1:u2", "missing")).resolves.toBeNull();
      await expect(repo.findByIds("conv_u1:u2", ["m1", "m1"])).resolves.toHaveLength(1);

      const firstDelivery = await repo.markDelivered(
        "conv_u1:u2",
        ["m1"],
        "u2",
        "2026-06-01T10:00:05.000Z",
      );

      expect(firstDelivery.changedIds).toEqual(["m1"]);

      const repeatedDelivery = await repo.markDelivered(
        "conv_u1:u2",
        ["m1"],
        "u2",
        "2026-06-01T10:00:09.000Z",
      );

      expect(repeatedDelivery.changedIds).toEqual([]);
      expect(repeatedDelivery.messages).toMatchObject([
        { id: "m1", deliveredAt: "2026-06-01T10:00:05.000Z" },
      ]);

      await expect(
        repo.markDelivered("conv_u1:u2", ["missing"], "u2", "2026-06-01T10:00:09.000Z"),
      ).resolves.toEqual({ messages: [], changedIds: [] });
      await expect(
        repo.markRead("conv_u1:u2", ["missing"], "u2", "2026-06-01T10:00:09.000Z"),
      ).resolves.toEqual({ messages: [], changedIds: [] });
    });
  });
}
