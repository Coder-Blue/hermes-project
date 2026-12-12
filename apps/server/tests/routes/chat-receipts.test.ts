import { describe, expect, it } from "vitest";
import type { AppRouter } from "../../src/context/app-context.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryMessageRepository } from "../../src/repositories/message-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { DomainEvent, UserRecord } from "../../src/types/domain.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

type ReceiptRequestBody =
  | { readonly body: string }
  | { readonly messageIds: readonly string[] }
  | { readonly userId: string };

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

function postJson(
  app: AppRouter,
  path: string,
  token: string,
  body: ReceiptRequestBody,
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

describe("chat receipts and membership revocation", () => {
  it("tracks delivery and read receipts and rejects self-acknowledgement or missing messages", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Minh"),
      makeVerifiedUser("u2", "Lan"),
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
    const events: DomainEvent[] = [];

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
      onEvent: (event) => {
        events.push(event);
      },
    });

    const firstSend = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Chao Lan" },
      "send-1",
    );

    expect(firstSend.status).toBe(201);

    const secondSend = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u1",
      { body: "Khoe khong?" },
      "send-2",
    );

    expect(secondSend.status).toBe(201);

    const missingDeliveryMsg = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u2/delivered",
      "dev-u2",
      { messageIds: ["msg-unknown"] },
    );

    expect(missingDeliveryMsg.status).toBe(404);
    await expect(missingDeliveryMsg.json()).resolves.toMatchObject({
      error: { code: "MESSAGE_NOT_FOUND" },
    });

    const senderSelfDeliver = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u2/delivered",
      "dev-u1",
      { messageIds: ["msg-1"] },
    );

    expect(senderSelfDeliver.status).toBe(403);
    await expect(senderSelfDeliver.json()).resolves.toMatchObject({
      error: { code: "CANNOT_ACKNOWLEDGE_OWN_MESSAGE" },
    });

    const senderSelfRead = await postJson(app, "/api/v1/conversations/conv_u1:u2/read", "dev-u1", {
      messageIds: ["msg-1"],
    });

    expect(senderSelfRead.status).toBe(403);
    await expect(senderSelfRead.json()).resolves.toMatchObject({
      error: { code: "CANNOT_READ_OWN_MESSAGE" },
    });

    nowMs = Date.parse("2026-06-01T10:00:10.000Z");

    const deliveredRes = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u2/delivered",
      "dev-u2",
      { messageIds: ["msg-1", "msg-2"] },
    );

    expect(deliveredRes.status).toBe(200);
    await expect(deliveredRes.json()).resolves.toMatchObject({
      messages: [
        { id: "msg-1", deliveredAt: "2026-06-01T10:00:10.000Z", readAt: null },
        { id: "msg-2", deliveredAt: "2026-06-01T10:00:10.000Z", readAt: null },
      ],
    });

    nowMs = Date.parse("2026-06-01T10:00:15.000Z");

    const readRes = await postJson(app, "/api/v1/conversations/conv_u1:u2/read", "dev-u2", {
      messageIds: ["msg-1"],
    });

    expect(readRes.status).toBe(200);
    await expect(readRes.json()).resolves.toMatchObject({
      messages: [
        {
          id: "msg-1",
          deliveredAt: "2026-06-01T10:00:10.000Z",
          readAt: "2026-06-01T10:00:15.000Z",
        },
      ],
    });

    expect(events.at(-1)).toEqual({
      type: "chat.read",
      conversationId: "conv_u1:u2",
      messageIds: ["msg-1"],
      readBy: "u2",
      readAt: "2026-06-01T10:00:15.000Z",
    });
  });

  it("refuses reads, writes, delivery, and read receipts immediately after block or unfriend", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Minh"),
      makeVerifiedUser("u2", "Lan"),
      makeVerifiedUser("u3", "Khoa"),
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
        createdAt: "2026-06-01T08:00:00.000Z",
        removedAt: null,
      },
    ]);

    const blocks = createInMemoryBlockRepository();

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
        createdAt: "2026-06-01T08:00:00.000Z",
        lastMessageAt: null,
      },
    ]);

    const app = createTestApp({
      userRepository: users,
      friendshipRepository: friendships,
      blockRepository: blocks,
      conversationRepository: conversations,
    });

    const blockRes = await postJson(
      app,
      "/api/v1/friends/blocks",
      "dev-u1",
      { userId: "u2" },
      "blk-1",
    );

    expect(blockRes.status).toBe(200);

    const blockedSend = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u2/messages",
      "dev-u2",
      { body: "Con o do khong?" },
      "msg-after-block",
    );

    expect(blockedSend.status).toBe(403);
    await expect(blockedSend.json()).resolves.toMatchObject({
      error: { code: "PAIR_BLOCKED" },
    });

    const blockedRead = await app.request("/api/v1/conversations/conv_u1:u2/messages", {
      headers: authHeaders("dev-u2"),
    });

    expect(blockedRead.status).toBe(403);
    await expect(blockedRead.json()).resolves.toMatchObject({
      error: { code: "PAIR_BLOCKED" },
    });

    const unfriendRes = await app.request("/api/v1/friends/u3", {
      method: "DELETE",
      headers: authHeaders("dev-u1"),
    });

    expect(unfriendRes.status).toBe(200);

    const unfriendedSend = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u3/messages",
      "dev-u3",
      { body: "Chao cau" },
      "msg-after-unfriend",
    );

    expect(unfriendedSend.status).toBe(403);
    await expect(unfriendedSend.json()).resolves.toMatchObject({
      error: { code: "FRIENDSHIP_INACTIVE" },
    });

    const unfriendedAck = await postJson(
      app,
      "/api/v1/conversations/conv_u1:u3/delivered",
      "dev-u3",
      { messageIds: ["msg-1"] },
    );

    expect(unfriendedAck.status).toBe(403);
    await expect(unfriendedAck.json()).resolves.toMatchObject({
      error: { code: "FRIENDSHIP_INACTIVE" },
    });
  });
});
