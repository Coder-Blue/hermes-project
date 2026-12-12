import * as v from "valibot";
import { describe, expect, it } from "vitest";
import type { AppRouter } from "../../src/context/app-context.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryMessageRepository } from "../../src/repositories/message-repository.js";
import { createInMemoryProfileRepository } from "../../src/repositories/profile-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { UserRecord } from "../../src/types/domain.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

const MessagePageResponseSchema = v.object({
  messages: v.array(
    v.object({
      id: v.string(),
      conversationId: v.string(),
      senderId: v.string(),
      body: v.string(),
      sentAt: v.string(),
      deliveredAt: v.nullable(v.string()),
      readAt: v.nullable(v.string()),
    }),
  ),
  nextCursor: v.nullable(v.string()),
});

type SendMessageBody = { readonly body: string };

function makeVerifiedUser(id: string, displayName: string, isSuspended = false): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName,
    birthDate: "1998-05-10",
    isSuspended,
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
  };
}

function makeUnverifiedUser(id: string): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: null,
    birthDate: null,
    isSuspended: false,
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
  };
}

function postMessage(
  app: AppRouter,
  path: string,
  token: string,
  body: SendMessageBody,
  idempotencyKey?: string,
): Promise<Response> {
  const headers =
    idempotencyKey === undefined
      ? {
          ...authHeaders(token),
          "Content-Type": "application/json",
        }
      : {
          ...authHeaders(token),
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        };

  return Promise.resolve(
    app.request(path, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

describe("chat routes (/api/v1/conversations)", () => {
  it("enforces auth, suspension, and age verification gates", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("suspended", "Suspended", true),
      makeUnverifiedUser("unverified"),
    ]);

    const app = createTestApp({ userRepository: users });

    const unauthRes = await app.request("/api/v1/conversations");

    expect(unauthRes.status).toBe(401);

    const suspendedRes = await app.request("/api/v1/conversations", {
      headers: authHeaders("dev-suspended"),
    });

    expect(suspendedRes.status).toBe(403);
    await expect(suspendedRes.json()).resolves.toMatchObject({
      error: { code: "ACCOUNT_SUSPENDED" },
    });

    const unverifiedRes = await app.request("/api/v1/conversations", {
      headers: authHeaders("dev-unverified"),
    });

    expect(unverifiedRes.status).toBe(403);
    await expect(unverifiedRes.json()).resolves.toMatchObject({
      error: { code: "AGE_VERIFICATION_REQUIRED" },
    });
  });

  it("lists only conversations with active, unblocked friendships ordered by recent activity", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Minh"),
      makeVerifiedUser("u2", "Lan"),
      makeVerifiedUser("u3", "Khoa"),
      makeVerifiedUser("u4", "Trang"),
      makeVerifiedUser("u5", "Nam"),
    ]);

    const profiles = createInMemoryProfileRepository([
      {
        userId: "u2",
        bio: null,
        avatarUrl: "https://cdn.example.com/u2.png",
        gender: null,
        languages: ["vi"],
        interests: [],
        smoking: null,
        dateMode: {
          enabled: false,
          matchableFields: [],
          preferences: {
            ageRange: null,
            genders: [],
            languages: [],
            interests: [],
            smoking: null,
          },
        },
        createdAt: "2026-06-01T00:00:00.000Z",
        updatedAt: "2026-06-01T00:00:00.000Z",
      },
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
        removedAt: "2026-06-01T09:30:00.000Z",
      },
      {
        id: "u1:u4",
        userLow: "u1",
        userHigh: "u4",
        createdAt: "2026-06-01T10:00:00.000Z",
        removedAt: null,
      },
      {
        id: "u1:u5",
        userLow: "u1",
        userHigh: "u5",
        createdAt: "2026-06-01T11:30:00.000Z",
        removedAt: null,
      },
    ]);

    const blocks = createInMemoryBlockRepository([
      {
        blockerId: "u4",
        blockedId: "u1",
        createdAt: "2026-06-01T10:05:00.000Z",
      },
    ]);

    const conversations = createInMemoryConversationRepository([
      {
        id: "conv_u1:u2",
        friendshipId: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        lastMessageAt: "2026-06-01T11:00:00.000Z",
      },
      {
        id: "conv_u1:u3",
        friendshipId: "u1:u3",
        userLow: "u1",
        userHigh: "u3",
        createdAt: "2026-06-01T09:00:00.000Z",
        lastMessageAt: null,
      },
      {
        id: "conv_u1:u4",
        friendshipId: "u1:u4",
        userLow: "u1",
        userHigh: "u4",
        createdAt: "2026-06-01T10:00:00.000Z",
        lastMessageAt: null,
      },
      {
        id: "conv_u1:u5",
        friendshipId: "u1:u5",
        userLow: "u1",
        userHigh: "u5",
        createdAt: "2026-06-01T11:30:00.000Z",
        lastMessageAt: null,
      },
    ]);

    const app = createTestApp({
      userRepository: users,
      profileRepository: profiles,
      friendshipRepository: friendships,
      blockRepository: blocks,
      conversationRepository: conversations,
    });

    const response = await app.request("/api/v1/conversations", {
      headers: authHeaders("dev-u1"),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      conversations: [
        {
          id: "conv_u1:u5",
          friendshipId: "u1:u5",
          partner: { id: "u5", displayName: "Nam" },
          partnerAvatarUrl: null,
          createdAt: "2026-06-01T11:30:00.000Z",
          lastMessageAt: null,
        },
        {
          id: "conv_u1:u2",
          friendshipId: "u1:u2",
          partner: { id: "u2", displayName: "Lan" },
          partnerAvatarUrl: "https://cdn.example.com/u2.png",
          createdAt: "2026-06-01T08:00:00.000Z",
          lastMessageAt: "2026-06-01T11:00:00.000Z",
        },
      ],
    });
  });

  it("sends messages idempotently and paginates equal timestamps with stable cursors", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Minh"),
      makeVerifiedUser("u2", "Lan"),
      makeVerifiedUser("outsider", "Khach"),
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
      {
        id: "conv_u1:u2",
        friendshipId: "u1:u2",
        userLow: "u1",
        userHigh: "u2",
        createdAt: "2026-06-01T08:00:00.000Z",
        lastMessageAt: null,
      },
    ]);

    const messages = createInMemoryMessageRepository();

    let nowMs = Date.parse("2026-06-01T10:00:00.000Z");
    let seq = 0;

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      conversationRepository: conversations,
      messageRepository: messages,
      clock: () => new Date(nowMs),
      idGenerator: () => {
        seq += 1;

        return `msg-${seq}`;
      },
    });

    const notFoundRes = await app.request("/api/v1/conversations/conv_missing/messages", {
      headers: authHeaders("dev-u1"),
    });

    expect(notFoundRes.status).toBe(404);
    await expect(notFoundRes.json()).resolves.toMatchObject({
      error: { code: "CONVERSATION_NOT_FOUND" },
    });

    const missingKey = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Chao Lan" },
    );

    expect(missingKey.status).toBe(400);

    const invalidControlRes = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Chao\u0000Lan" },
      "send-invalid",
    );

    expect(invalidControlRes.status).toBe(400);

    const firstSend = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Chao Lan" },
      "send-1",
    );

    expect(firstSend.status).toBe(201);
    await expect(firstSend.json()).resolves.toEqual({
      message: {
        id: "msg-1",
        conversationId: "conv_u1:u2",
        senderId: "u1",
        body: "Chao Lan",
        sentAt: "2026-06-01T10:00:00.000Z",
        deliveredAt: null,
        readAt: null,
      },
    });

    const replaySend = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Chao Lan" },
      "send-1",
    );

    expect(replaySend.status).toBe(201);
    expect(seq).toBe(1);

    const reusedKey = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Tin nhan khac" },
      "send-1",
    );

    expect(reusedKey.status).toBe(409);

    nowMs = Date.parse("2026-06-01T10:00:05.000Z");

    const tie1 = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u2",
      { body: "Chao Minh" },
      "send-2",
    );

    expect(tie1.status).toBe(201);

    const tie2 = await postMessage(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Khoe khong?" },
      "send-3",
    );

    expect(tie2.status).toBe(201);

    const page1Res = await app.request("/api/v1/conversations/conv_u1:u2/messages?limit=2", {
      headers: authHeaders("dev-u1"),
    });

    expect(page1Res.status).toBe(200);

    const page1Body = v.parse(MessagePageResponseSchema, await page1Res.json());

    expect(page1Body.messages.map((item) => item.id)).toEqual(["msg-3", "msg-2"]);
    expect(page1Body.nextCursor).not.toBeNull();

    const page2Res = await app.request(
      `/api/v1/conversations/conv_u1:u2/messages?limit=2&cursor=${page1Body.nextCursor ?? ""}`,
      { headers: authHeaders("dev-u1") },
    );

    expect(page2Res.status).toBe(200);

    const page2Body = v.parse(MessagePageResponseSchema, await page2Res.json());

    expect(page2Body.messages.map((item) => item.id)).toEqual(["msg-1"]);
    expect(page2Body.nextCursor).toBeNull();

    const invalidCursorRes = await app.request(
      "/api/v1/conversations/conv_u1:u2/messages?cursor=bad-cursor",
      { headers: authHeaders("dev-u1") },
    );

    expect(invalidCursorRes.status).toBe(400);
    await expect(invalidCursorRes.json()).resolves.toMatchObject({
      error: { code: "INVALID_CURSOR" },
    });

    const nonMemberRes = await app.request("/api/v1/conversations/conv_u1:u2/messages", {
      headers: authHeaders("dev-outsider"),
    });

    expect(nonMemberRes.status).toBe(403);
    await expect(nonMemberRes.json()).resolves.toMatchObject({
      error: { code: "NOT_CONVERSATION_MEMBER" },
    });
  });
});
