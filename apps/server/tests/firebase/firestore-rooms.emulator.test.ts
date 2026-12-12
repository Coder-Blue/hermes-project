import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createFirestoreRoomRepository } from "../../src/repositories/firebase/room-repository.js";
import { defineRoomRepositoryContractTests } from "../repositories/room-repository.contract.js";
import {
  encodeBlock,
  makeBlockDocumentId,
} from "../../src/repositories/firebase/social-documents.js";

let db: Firestore;
const at = "2026-12-12T10:00:00.000Z";

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f8-room-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const response = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f8-room-tests/documents",
    { method: "DELETE" },
  );

  expect(response.status).toBe(200);
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

defineRoomRepositoryContractTests("Firestore", () => createFirestoreRoomRepository(db));

async function createRoom() {
  const repo = createFirestoreRoomRepository(db);
  await repo.create(
    {
      id: "race",
      ownerId: "u1",
      title: "Room",
      state: "created",
      maxParticipants: 5,
      createdAt: at,
      endedAt: null,
      endedBy: null,
    },
    { roomId: "race", userId: "u1", role: "owner", joinedAt: at, leftAt: null, leaveReason: null },
  );

  return repo;
}

describe("F8 room transactions", () => {
  it("checks committed blocks in either direction inside the join transaction", async () => {
    const repo = await createRoom();

    for (const [blockerId, blockedId] of [
      ["u1", "u2"],
      ["u2", "u1"],
    ] as const) {
      const reference = db.doc(`blocks/${makeBlockDocumentId(blockerId, blockedId)}`);
      await reference.set(encodeBlock({ blockerId, blockedId, createdAt: at }));
      await expect(repo.joinParticipant("race", "u2", at)).rejects.toMatchObject({
        code: "ROOM_BLOCKED_CONFLICT",
        status: 403,
      });
      expect((await db.doc("rooms/race/participants/u2").get()).exists).toBe(false);
      expect((await db.doc("room_memberships/u2/rooms/race").get()).exists).toBe(false);
      await reference.delete();
    }
  });
  it("admits at most five participants under concurrent joins and stores membership pointers", async () => {
    const repo = await createRoom();

    const results = await Promise.all(
      ["u2", "u3", "u4", "u5", "u6"].map((id) => repo.joinParticipant("race", id, at)),
    );

    expect(results.filter((result) => result.ok)).toHaveLength(4);
    expect(results.filter((result) => !result.ok)).toEqual([{ ok: false, reason: "ROOM_FULL" }]);
    const room = await repo.findById("race");
    expect(room?.participants.filter((participant) => participant.leftAt === null)).toHaveLength(5);

    for (const participant of room?.participants ?? []) {
      expect(await repo.listActiveByUserId(participant.userId)).toHaveLength(1);
    }
  });

  it("keeps duplicate creates and joins idempotent and removes every pointer on owner end", async () => {
    const repo = await createRoom();
    const original = await repo.findById("race");

    if (original === null) {
      throw new Error("Missing fixture");
    }

    await repo.joinParticipant("race", "u2", at);
    const originalOwner = original.participants[0];

    if (originalOwner === undefined) {
      throw new Error("Missing owner fixture");
    }

    const duplicate = await repo.create({ ...original.room, title: "Replacement" }, originalOwner);
    expect(duplicate.room.title).toBe("Room");
    expect(duplicate.participants).toHaveLength(2);
    expect(await repo.joinParticipant("race", "u2", at)).toMatchObject({
      ok: true,
      alreadyJoined: true,
    });
    await repo.endRoom("race", "u1", at);
    expect(await repo.listActiveByUserId("u1")).toEqual([]);
    expect(await repo.listActiveByUserId("u2")).toEqual([]);
  });

  it("persists block eviction and transfers ownership without exposing stale active membership", async () => {
    const repo = await createRoom();
    await repo.joinParticipant("race", "u2", at);
    await repo.joinParticipant("race", "u3", at);
    expect(await repo.leaveParticipant("race", "u1", at, "blocked")).toMatchObject({
      ok: true,
      nextOwnerId: "u2",
      room: { ownerId: "u2", state: "created" },
    });
    expect(await repo.listActiveByUserId("u1")).toEqual([]);
    expect(
      (await repo.findById("race"))?.participants.find(
        (participant) => participant.userId === "u1",
      ),
    ).toMatchObject({ leftAt: at, leaveReason: "blocked" });
    expect(await repo.listActiveByUserId("u2")).toHaveLength(1);
  });
});
