import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AppRouter } from "../../src/context/app-context.js";
import { createFirestoreBlockRepository } from "../../src/repositories/firebase/block-repository.js";
import { createFirestoreConversationRepository } from "../../src/repositories/firebase/conversation-repository.js";
import { createFirestoreFriendshipRepository } from "../../src/repositories/firebase/friendship-repository.js";
import { createFirestoreMessageRepository } from "../../src/repositories/firebase/message-repository.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

let db: Firestore;
const conversationId = "conv_u1:u2";
const nowIso = "2026-06-01T10:00:00.000Z";
const basePath = `/api/v1/conversations/${conversationId}`;

function app() {
  return createTestApp({
    userRepository: createFirestoreUserRepository(db),
    friendshipRepository: createFirestoreFriendshipRepository(db),
    blockRepository: createFirestoreBlockRepository(db),
    conversationRepository: createFirestoreConversationRepository(db),
    messageRepository: createFirestoreMessageRepository(db),
    clock: () => new Date(nowIso),
    idGenerator: () => "persisted-message",
  });
}

function postJson(
  target: AppRouter,
  path: string,
  userId: string,
  body: { body: string } | { messageIds: string[] },
) {
  return target.request(path, {
    method: "POST",
    headers: {
      ...authHeaders(`dev-${userId}`),
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
}

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f7-chat-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const reset = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f7-chat-tests/documents",
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);
  const users = createFirestoreUserRepository(db);

  for (const id of ["u1", "u2", "u3"]) {
    await users.save({
      id,
      email: `${id}@example.com`,
      phoneNumber: null,
      signInProvider: "password",
      displayName: id,
      birthDate: "1998-05-10",
      isSuspended: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await createFirestoreFriendshipRepository(db).createIfAbsent({
    id: "u1:u2",
    userLow: "u1",
    userHigh: "u2",
    createdAt: nowIso,
    removedAt: null,
  });
  await createFirestoreConversationRepository(db).createIfAbsent({
    id: conversationId,
    friendshipId: "u1:u2",
    userLow: "u1",
    userHigh: "u2",
    createdAt: nowIso,
    lastMessageAt: null,
  });
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

describe("F7 M5 HTTP flows with injected Firestore adapters", () => {
  it("persists messages, activity, delivery, and read receipts across app instances", async () => {
    const senderApp = app();
    const sent = await postJson(senderApp, `${basePath}/messages`, "u1", { body: "Xin chao" });
    expect(sent.status).toBe(201);
    await expect(sent.json()).resolves.toMatchObject({
      message: { id: "persisted-message", body: "Xin chao" },
    });

    const recipientApp = app();

    const list = await recipientApp.request("/api/v1/conversations", {
      headers: authHeaders("dev-u2"),
    });

    expect(list.status).toBe(200);
    await expect(list.json()).resolves.toMatchObject({
      conversations: [{ id: conversationId, lastMessageAt: nowIso }],
    });

    const messages = await recipientApp.request(`${basePath}/messages?limit=1`, {
      headers: authHeaders("dev-u2"),
    });

    expect(messages.status).toBe(200);
    await expect(messages.json()).resolves.toMatchObject({
      messages: [{ id: "persisted-message", deliveredAt: null, readAt: null }],
      nextCursor: null,
    });

    const ownReceipt = await postJson(senderApp, `${basePath}/delivered`, "u1", {
      messageIds: ["persisted-message"],
    });

    expect(ownReceipt.status).toBe(403);

    const delivered = await postJson(recipientApp, `${basePath}/delivered`, "u2", {
      messageIds: ["persisted-message"],
    });

    expect(delivered.status).toBe(200);
    await expect(delivered.json()).resolves.toMatchObject({
      messages: [{ deliveredAt: nowIso, readAt: null }],
    });

    const read = await postJson(app(), `${basePath}/read`, "u2", {
      messageIds: ["persisted-message"],
    });

    expect(read.status).toBe(200);
    await expect(read.json()).resolves.toMatchObject({
      messages: [{ deliveredAt: nowIso, readAt: nowIso }],
    });
    await expect(
      createFirestoreMessageRepository(db).findById(conversationId, "persisted-message"),
    ).resolves.toMatchObject({ deliveredAt: nowIso, readAt: nowIso });
  });

  it("refuses outsider access and hides blocked or removed friendships on every chat path", async () => {
    const target = app();
    expect(
      (await postJson(target, `${basePath}/messages`, "u1", { body: "Xin chao" })).status,
    ).toBe(201);

    const outsider = await target.request(`${basePath}/messages`, {
      headers: authHeaders("dev-u3"),
    });

    expect(outsider.status).toBe(403);
    await expect(outsider.json()).resolves.toMatchObject({
      error: { code: "NOT_CONVERSATION_MEMBER" },
    });

    await createFirestoreBlockRepository(db).block({
      blockerId: "u2",
      blockedId: "u1",
      createdAt: nowIso,
    });

    for (const userId of ["u1", "u2"]) {
      const list = await target.request("/api/v1/conversations", {
        headers: authHeaders(`dev-${userId}`),
      });

      expect(list.status).toBe(200);
      await expect(list.json()).resolves.toEqual({ conversations: [] });

      const messages = await target.request(`${basePath}/messages`, {
        headers: authHeaders(`dev-${userId}`),
      });

      expect(messages.status).toBe(403);
      await expect(messages.json()).resolves.toMatchObject({ error: { code: "PAIR_BLOCKED" } });

      for (const suffix of ["delivered", "read"]) {
        const receipt = await postJson(target, `${basePath}/${suffix}`, userId, {
          messageIds: ["persisted-message"],
        });

        expect(receipt.status).toBe(403);
        await expect(receipt.json()).resolves.toMatchObject({ error: { code: "PAIR_BLOCKED" } });
      }

      const send = await postJson(target, `${basePath}/messages`, userId, { body: "Blocked" });
      expect(send.status).toBe(403);
      await expect(send.json()).resolves.toMatchObject({ error: { code: "PAIR_BLOCKED" } });
    }

    await createFirestoreBlockRepository(db).unblock("u2", "u1");
    await createFirestoreFriendshipRepository(db).removeBetweenUsers("u1", "u2", nowIso);
    const list = await app().request("/api/v1/conversations", { headers: authHeaders("dev-u1") });
    expect(list.status).toBe(200);
    await expect(list.json()).resolves.toEqual({ conversations: [] });
    const refused = await postJson(app(), `${basePath}/messages`, "u1", { body: "Removed" });
    expect(refused.status).toBe(403);
    await expect(refused.json()).resolves.toMatchObject({ error: { code: "FRIENDSHIP_INACTIVE" } });

    const stored = await db
      .collection("conversations")
      .doc(conversationId)
      .collection("messages")
      .get();

    expect(stored.size).toBe(1);
  });
});
