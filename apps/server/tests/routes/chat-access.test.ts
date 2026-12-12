import { describe, expect, it } from "vitest";
import type { AppRouter } from "../../src/context/app-context.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryMessageRepository } from "../../src/repositories/message-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { ConversationRecord, UserRecord } from "../../src/types/domain.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

type RequestBody = { readonly body: string } | { readonly messageIds: readonly string[] };

function makeVerifiedUser(id: string, isSuspended = false): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: id,
    birthDate: "1998-05-10",
    isSuspended,
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
  };
}

function makeConversation(id: string, friendshipId: string): ConversationRecord {
  const [userLow = "u1", userHigh = "u2"] = friendshipId.split(":");

  return {
    id,
    friendshipId,
    userLow,
    userHigh,
    createdAt: "2026-06-01T09:00:00.000Z",
    lastMessageAt: null,
  };
}

function postJson(
  app: AppRouter,
  path: string,
  token: string,
  body: RequestBody,
  idempotencyKey?: string,
): Promise<Response> {
  const baseHeaders = {
    ...authHeaders(token),
    "Content-Type": "application/json",
  };

  const headers =
    idempotencyKey === undefined
      ? baseHeaders
      : { ...baseHeaders, "Idempotency-Key": idempotencyKey };

  return Promise.resolve(
    app.request(path, { method: "POST", headers, body: JSON.stringify(body) }),
  );
}

describe("chat access refusals", () => {
  it("rejects a suspended account on every chat read and write", async () => {
    const users = createInMemoryUserRepository([makeVerifiedUser("suspended", true)]);
    const app = createTestApp({ userRepository: users });
    const headers = authHeaders("dev-suspended");

    const calls = [
      app.request("/api/v1/conversations", { headers }),
      app.request("/api/v1/conversations/conv_u1:u2/messages", { headers }),
      postJson(
        app,
        "/api/v1/conversations/conv_u1:u2/messages",
        "dev-suspended",
        {
          body: "Xin chao",
        },
        "suspended-send",
      ),
      postJson(app, "/api/v1/conversations/conv_u1:u2/delivered", "dev-suspended", {
        messageIds: ["msg-1"],
      }),
      postJson(app, "/api/v1/conversations/conv_u1:u2/read", "dev-suspended", {
        messageIds: ["msg-1"],
      }),
    ];

    for (const response of await Promise.all(calls)) {
      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "ACCOUNT_SUSPENDED" },
      });
    }
  });

  it("rejects send, delivery, and read for an outsider", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1"),
      makeVerifiedUser("u2"),
      makeVerifiedUser("outsider"),
    ]);

    const friendships = createInMemoryFriendshipRepository([
      {
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        removedAt: null,
      },
    ]);

    const conversations = createInMemoryConversationRepository([
      makeConversation("conv_u1:u2", "u1:u2"),
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      conversationRepository: conversations,
    });

    const calls = [
      postJson(
        app,
        "/api/v1/conversations/conv_u1:u2/messages",
        "dev-outsider",
        {
          body: "Xin chao",
        },
        "outsider-send",
      ),
      postJson(app, "/api/v1/conversations/conv_u1:u2/delivered", "dev-outsider", {
        messageIds: ["msg-1"],
      }),
      postJson(app, "/api/v1/conversations/conv_u1:u2/read", "dev-outsider", {
        messageIds: ["msg-1"],
      }),
    ];

    for (const response of await Promise.all(calls)) {
      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "NOT_CONVERSATION_MEMBER" },
      });
    }
  });

  it("returns MESSAGE_NOT_FOUND when a read receipt names an unknown message", async () => {
    const users = createInMemoryUserRepository([makeVerifiedUser("u1"), makeVerifiedUser("u2")]);

    const friendships = createInMemoryFriendshipRepository([
      {
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        removedAt: null,
      },
    ]);

    const conversations = createInMemoryConversationRepository([
      makeConversation("conv_u1:u2", "u1:u2"),
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      conversationRepository: conversations,
      messageRepository: createInMemoryMessageRepository(),
    });

    const response = await postJson(app, "/api/v1/conversations/conv_u1:u2/read", "dev-u2", {
      messageIds: ["msg-missing"],
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "MESSAGE_NOT_FOUND" },
    });
  });

  it("returns an empty conversation list when the user has no active friendship", async () => {
    const users = createInMemoryUserRepository([makeVerifiedUser("u1")]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: createInMemoryFriendshipRepository(),
      conversationRepository: createInMemoryConversationRepository([
        makeConversation("conv_u1:u2", "u1:u2"),
      ]),
    });

    const response = await app.request("/api/v1/conversations", {
      headers: authHeaders("dev-u1"),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ conversations: [] });
  });

  it("hides conversations whose partner is suspended or missing", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1"),
      makeVerifiedUser("u2", true),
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
        id: "u1:missing",
        userLow: "u1",
        userHigh: "missing",
        createdAt: "2026-06-01T08:30:00.000Z",
        removedAt: null,
      },
    ]);

    const conversations = createInMemoryConversationRepository([
      makeConversation("conv_u1:u2", "u1:u2"),
      makeConversation("conv_u1:missing", "u1:missing"),
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      conversationRepository: conversations,
      blockRepository: createInMemoryBlockRepository(),
    });

    const response = await app.request("/api/v1/conversations", {
      headers: authHeaders("dev-u1"),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ conversations: [] });
  });

  it("refuses a delivery receipt after the partner blocks the sender", async () => {
    const users = createInMemoryUserRepository([makeVerifiedUser("u1"), makeVerifiedUser("u2")]);

    const friendships = createInMemoryFriendshipRepository([
      {
        id: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        removedAt: null,
      },
    ]);

    const conversations = createInMemoryConversationRepository([
      makeConversation("conv_u1:u2", "u1:u2"),
    ]);

    const blocks = createInMemoryBlockRepository([
      {
        blockerId: "u2",
        blockedId: "u1",
        createdAt: "2026-06-01T09:30:00.000Z",
      },
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      conversationRepository: conversations,
      blockRepository: blocks,
      messageRepository: createInMemoryMessageRepository(),
    });

    const response = await postJson(app, "/api/v1/conversations/conv_u1:u2/delivered", "dev-u2", {
      messageIds: ["msg-1"],
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "PAIR_BLOCKED" },
    });
  });
});
