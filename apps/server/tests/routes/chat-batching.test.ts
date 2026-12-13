import { describe, expect, it } from "vitest";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { UserRecord } from "../../src/types/domain.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

function makeVerifiedUser(id: string, displayName: string): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName,
    birthDate: "1998-05-10",
    isSuspended: false,
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
  };
}

describe("chat conversation block filtering", () => {
  it("filters the conversation list with one batch block check", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Minh"),
      makeVerifiedUser("u2", "Lan"),
      makeVerifiedUser("u3", "Khoa"),
      makeVerifiedUser("u4", "Trang"),
    ]);

    const friendships = createInMemoryFriendshipRepository([
      {
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        removedAt: null,
      },
      {
        id: "u1:u3",
        userLow: "u1",
        userHigh: "u3",
        createdAt: "2026-06-01T09:00:00.000Z",
        removedAt: null,
      },
    ]);

    const blocks = createInMemoryBlockRepository([
      {
        blockerId: "u3",
        blockedId: "u1",
        createdAt: "2026-06-01T09:30:00.000Z",
      },
      {
        blockerId: "u1",
        blockedId: "u4",
        createdAt: "2026-06-01T09:45:00.000Z",
      },
    ]);

    let batchCalls = 0;
    let perPairCalls = 0;

    const blockRepository = {
      ...blocks,
      async isBlocked(userA: string, userB: string): Promise<boolean> {
        perPairCalls += 1;

        return blocks.isBlocked(userA, userB);
      },
      async blockedPeerIds(userId: string, peerIds: readonly string[]): Promise<string[]> {
        batchCalls += 1;

        return blocks.blockedPeerIds(userId, peerIds);
      },
    };

    const conversations = createInMemoryConversationRepository([
      {
        id: "conv_u1:u2",
        friendshipId: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        lastMessageAt: null,
      },
      {
        id: "conv_u1:u3",
        friendshipId: "u1:u3",
        userLow: "u1",
        userHigh: "u3",
        createdAt: "2026-06-01T09:00:00.000Z",
        lastMessageAt: null,
      },
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      blockRepository,
      conversationRepository: conversations,
    });

    const response = await app.request("/api/v1/conversations", {
      headers: authHeaders("dev-u1"),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      conversations: [
        {
          id: "conv_u1:u2",
          friendshipId: "u1:u2",
          partner: { id: "u2", displayName: "Lan" },
          partnerAvatarUrl: null,
          createdAt: "2026-06-01T08:00:00.000Z",
          lastMessageAt: null,
        },
      ],
    });
    expect(batchCalls).toBe(1);
    expect(perPairCalls).toBe(0);
  });
});
