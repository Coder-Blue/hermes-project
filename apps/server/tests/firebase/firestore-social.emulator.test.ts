import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type { DomainEvent } from "../../src/domain/social.js";
import { createFirestoreBlockRepository } from "../../src/repositories/firebase/block-repository.js";
import { createFirestoreConversationRepository } from "../../src/repositories/firebase/conversation-repository.js";
import { createFirestoreFriendshipRepository } from "../../src/repositories/firebase/friendship-repository.js";
import { createFirestoreProfileRepository } from "../../src/repositories/firebase/profile-repository.js";
import { createFirestoreReportRepository } from "../../src/repositories/firebase/report-repository.js";
import { makeFriendshipDocumentId } from "../../src/repositories/firebase/social-documents.js";
import { createFirestoreSocialTransactions } from "../../src/repositories/firebase/social-transactions.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import { runSocialRepositoriesContractTests } from "../repositories/social-repositories.contract.js";
import { authHeaders } from "../support/helpers.js";

let db: Firestore;

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f6-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const reset = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f6-tests/documents",
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

runSocialRepositoriesContractTests("Firestore social repositories emulator", () => ({
  friendships: createFirestoreFriendshipRepository(db),
  blocks: createFirestoreBlockRepository(db),
  conversations: createFirestoreConversationRepository(db),
  reports: createFirestoreReportRepository(db),
}));

describe("F6 friendship and block transactions on Firestore emulator", () => {
  it("creates canonical friendship and conversation atomically and rolls back on failure", async () => {
    const tx = createFirestoreSocialTransactions(db);
    const friendships = createFirestoreFriendshipRepository(db);
    const conversations = createFirestoreConversationRepository(db);
    const blocks = createFirestoreBlockRepository(db);

    const [r1, r2] = await Promise.all([
      tx.createFriendshipAndConversation({
        userA: "bob",
        userB: "alice",
        createdAt: "2026-06-01T00:00:00.000Z",
      }),
      tx.createFriendshipAndConversation({
        userA: "alice",
        userB: "bob",
        createdAt: "2026-06-01T00:00:01.000Z",
      }),
    ]);

    expect(
      [r1.ok && r1.createdFriendship, r2.ok && r2.createdFriendship].filter(Boolean),
    ).toHaveLength(1);
    await expect(friendships.findByUsers("alice", "bob")).resolves.toMatchObject({
      id: "alice:bob",
      userLow: "alice",
      userHigh: "bob",
    });
    await expect(conversations.findByFriendshipId("alice:bob")).resolves.toMatchObject({
      id: "conv_alice:bob",
      friendshipId: "alice:bob",
    });

    await blocks.block({
      blockerId: "carol",
      blockedId: "alice",
      createdAt: "2026-06-01T00:02:00.000Z",
    });

    await expect(
      tx.createFriendshipAndConversation({
        userA: "alice",
        userB: "carol",
        createdAt: "2026-06-01T00:03:00.000Z",
      }),
    ).resolves.toEqual({ ok: false, reason: "PAIR_BLOCKED" });
    await expect(friendships.findByUsers("alice", "carol")).resolves.toBeNull();

    await db.collection("conversations").doc("conv_dave:erin").set({
      friendship_id: "corrupt",
      user_low: "erin",
      user_high: "dave",
      created_at: "not-an-iso-date",
      last_message_at: null,
    });

    await expect(
      tx.createFriendshipAndConversation({
        userA: "dave",
        userB: "erin",
        createdAt: "2026-06-01T00:04:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 503, code: "INVALID_STORED_DATA" });

    await expect(friendships.findByUsers("dave", "erin")).resolves.toBeNull();
  });

  it("handles double block, block after friendship, bidirectional reads, and rollback on failure", async () => {
    const tx = createFirestoreSocialTransactions(db);
    const blocks = createFirestoreBlockRepository(db);
    const friendships = createFirestoreFriendshipRepository(db);

    await friendships.createIfAbsent({
      id: "alice:bob",
      userLow: "alice",
      userHigh: "bob",
      createdAt: "2026-06-01T00:00:00.000Z",
      removedAt: null,
    });

    const blocked = await tx.blockAndRemoveFriendship({
      blockerId: "alice",
      blockedId: "bob",
      createdAt: "2026-06-01T00:01:00.000Z",
    });

    expect(blocked.createdBlock).toBe(true);
    expect(blocked.removedFriendship).toMatchObject({
      id: "alice:bob",
      removedAt: "2026-06-01T00:01:00.000Z",
    });

    const doubleBlocked = await tx.blockAndRemoveFriendship({
      blockerId: "alice",
      blockedId: "bob",
      createdAt: "2026-06-01T00:02:00.000Z",
    });

    expect(doubleBlocked.createdBlock).toBe(false);
    expect(doubleBlocked.block.createdAt).toBe("2026-06-01T00:01:00.000Z");
    expect(doubleBlocked.removedFriendship).toBeNull();
    await expect(blocks.isBlocked("alice", "bob")).resolves.toBe(true);
    await expect(blocks.isBlocked("bob", "alice")).resolves.toBe(true);
    await expect(friendships.findByUsers("alice", "bob")).resolves.toBeNull();

    await db.collection("friendships").doc(makeFriendshipDocumentId("dave", "erin")).set({
      user_low: "erin",
      user_high: "dave",
      created_at: "bad-date",
      removed_at: null,
    });

    await expect(
      tx.blockAndRemoveFriendship({
        blockerId: "dave",
        blockedId: "erin",
        createdAt: "2026-06-01T00:03:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 503, code: "INVALID_STORED_DATA" });

    await expect(blocks.isBlocked("dave", "erin")).resolves.toBe(false);
  });

  it("preserves M4 friend.removed event and report persistence across HTTP routes", async () => {
    const events: DomainEvent[] = [];
    const friendships = createFirestoreFriendshipRepository(db);

    const app = createApp({
      envSource: {
        NODE_ENV: "test",
        ALLOW_DEV_AUTH: "true",
      },
      userRepository: createFirestoreUserRepository(db),
      profileRepository: createFirestoreProfileRepository(db),
      friendshipRepository: friendships,
      blockRepository: createFirestoreBlockRepository(db),
      conversationRepository: createFirestoreConversationRepository(db),
      reportRepository: createFirestoreReportRepository(db),
      clock: () => new Date("2026-06-01T00:00:00.000Z"),
      onEvent: (event) => {
        events.push(event);
      },
    });

    for (const [token, name] of [
      ["dev-alice", "Minh Anh"],
      ["dev-bob", "Hoàng Nam"],
    ] as const) {
      const headers = { ...authHeaders(token), "Content-Type": "application/json" };
      expect((await app.request("/api/v1/auth/session", { headers })).status).toBe(200);
      expect(
        (
          await app.request("/api/v1/auth/verify-age", {
            method: "POST",
            headers,
            body: JSON.stringify({ birthDate: "2000-01-01", displayName: name }),
          })
        ).status,
      ).toBe(200);
    }

    await friendships.createIfAbsent({
      id: "alice:bob",
      userLow: "alice",
      userHigh: "bob",
      createdAt: "2026-06-01T00:00:00.000Z",
      removedAt: null,
    });

    const blockRes = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-alice"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-bob-1",
      },
      body: JSON.stringify({ userId: "bob" }),
    });

    expect(blockRes.status).toBe(200);
    expect(events).toEqual([
      {
        type: "friend.removed",
        friendshipId: "alice:bob",
        userIds: ["alice", "bob"],
        removedBy: "alice",
        reason: "blocked",
        occurredAt: "2026-06-01T00:00:00.000Z",
      },
    ]);

    const reportRes = await app.request("/api/v1/reports", {
      method: "POST",
      headers: {
        ...authHeaders("dev-alice"),
        "Content-Type": "application/json",
        "Idempotency-Key": "report-bob-1",
      },
      body: JSON.stringify({
        reportedUserId: "bob",
        category: "harassment",
        description: "Gửi tin nhắn làm phiền",
      }),
    });

    expect(reportRes.status).toBe(201);
  });
});
