import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createFirestoreBlockRepository } from "../../src/repositories/firebase/block-repository.js";
import { createFirestoreCallRepository } from "../../src/repositories/firebase/call-repository.js";
import { createFirestoreFriendshipRepository } from "../../src/repositories/firebase/friendship-repository.js";
import { createFirestoreRoomRepository } from "../../src/repositories/firebase/room-repository.js";
import { createFirestoreSessionTransactions } from "../../src/repositories/firebase/session-block-transactions.js";

const at = "2026-12-12T10:00:00.000Z";
let db: Firestore;

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f8-block-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const reset = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f8-block-tests/documents",
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);
  await createFirestoreFriendshipRepository(db).createIfAbsent({
    id: "u1:u2",
    userLow: "u1",
    userHigh: "u2",
    createdAt: at,
    removedAt: null,
  });
  const rooms = createFirestoreRoomRepository(db);
  await rooms.create(
    {
      id: "r1",
      ownerId: "u1",
      title: null,
      state: "created",
      maxParticipants: 5,
      createdAt: at,
      endedAt: null,
      endedBy: null,
    },
    { roomId: "r1", userId: "u1", role: "owner", joinedAt: at, leftAt: null, leaveReason: null },
  );
  await rooms.joinParticipant("r1", "u2", at);
  await rooms.joinParticipant("r1", "u3", at);
  expect(
    await createFirestoreCallRepository(db).create({
      id: "c1",
      callerId: "u1",
      calleeId: "u2",
      state: "ringing",
      createdAt: at,
      ringExpiresAt: "2026-12-12T10:00:30.000Z",
      acceptedAt: null,
      endedAt: null,
      endedBy: null,
      endReason: null,
    }),
  ).toMatchObject({ ok: true });
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

describe("F8 atomic block, friendship removal, room eviction and call termination", () => {
  it("prevents a concurrent join or new call from surviving the block", async () => {
    const rooms = createFirestoreRoomRepository(db);
    const calls = createFirestoreCallRepository(db);
    await rooms.leaveParticipant("r1", "u2", at);
    expect(
      await calls.transitionState({
        callId: "c1",
        expectedStates: ["ringing"],
        nextState: "ended",
        endedAt: at,
        endedBy: "u1",
        endReason: "cancelled",
      }),
    ).toMatchObject({ ok: true });

    const results = await Promise.allSettled([
      createFirestoreSessionTransactions(db).blockAndEvictSessions({
        blockerId: "u1",
        blockedId: "u2",
        createdAt: at,
      }),
      rooms.joinParticipant("r1", "u2", at),
      calls.create({
        id: "c2",
        callerId: "u1",
        calleeId: "u2",
        state: "ringing",
        createdAt: at,
        ringExpiresAt: "2026-12-12T10:00:30.000Z",
        acceptedAt: null,
        endedAt: null,
        endedBy: null,
        endReason: null,
      }),
    ]);

    expect(results[0]?.status).toBe("fulfilled");

    for (const result of results.slice(1)) {
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({ status: 403 });
      }
    }

    expect(await rooms.listActiveByUserId("u2")).toEqual([]);
    expect(await calls.findActiveByUserId("u1")).toBeNull();
    expect(await calls.findActiveByUserId("u2")).toBeNull();
  });

  it("commits every affected session with the block and remains idempotent", async () => {
    const tx = createFirestoreSessionTransactions(db);

    const result = await tx.blockAndEvictSessions({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: at,
    });

    expect(result).toMatchObject({
      createdBlock: true,
      removedFriendship: { id: "u1:u2" },
      endedCall: { id: "c1", state: "ended", endReason: "blocked" },
    });
    expect(result.evictedRooms).toHaveLength(1);
    expect(await createFirestoreBlockRepository(db).isBlocked("u2", "u1")).toBe(true);
    expect(await createFirestoreFriendshipRepository(db).findByUsers("u1", "u2")).toBeNull();
    const rooms = createFirestoreRoomRepository(db);
    expect(await rooms.listActiveByUserId("u2")).toEqual([]);
    expect((await rooms.findById("r1"))?.room.state).toBe("created");
    expect(await createFirestoreCallRepository(db).findActiveByUserId("u1")).toBeNull();
    expect(await createFirestoreCallRepository(db).findActiveByUserId("u2")).toBeNull();
    await expect(rooms.joinParticipant("r1", "u2", at)).rejects.toMatchObject({
      code: "ROOM_BLOCKED_CONFLICT",
    });

    const duplicate = await tx.blockAndEvictSessions({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: "2026-12-12T10:01:00.000Z",
    });

    expect(duplicate).toMatchObject({
      createdBlock: false,
      removedFriendship: null,
      evictedRooms: [],
      endedCall: null,
    });
    expect(duplicate.block.createdAt).toBe(at);
  });

  it("rolls back all effects if an affected stored room is corrupt", async () => {
    await db.doc("rooms/r1/participants/u2").set({ private_note: "must-not-escape" });
    const tx = createFirestoreSessionTransactions(db);
    await expect(
      tx.blockAndEvictSessions({ blockerId: "u1", blockedId: "u2", createdAt: at }),
    ).rejects.toMatchObject({ code: "INVALID_STORED_DATA" });
    expect(await createFirestoreBlockRepository(db).isBlocked("u1", "u2")).toBe(false);
    expect(await createFirestoreFriendshipRepository(db).findByUsers("u1", "u2")).not.toBeNull();
    expect(await createFirestoreCallRepository(db).findActiveByUserId("u1")).toMatchObject({
      id: "c1",
      state: "ringing",
    });
  });
});
