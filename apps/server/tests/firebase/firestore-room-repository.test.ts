import { describe, expect, it, vi } from "vitest";
import { createFirestoreRoomRepository } from "../../src/repositories/firebase/room-repository.js";
import { makeBlockDocumentId } from "../../src/repositories/firebase/social-documents.js";
import { encodeRoom } from "../../src/repositories/firebase/room-documents.js";
import type { RoomParticipantRecord, RoomRecord } from "../../src/types/domain.js";
import { defineRoomRepositoryContractTests } from "../repositories/room-repository.contract.js";
import { roomFirestoreFixture } from "../support/firestore-room-fixture.js";

const at = "2026-12-12T10:00:00.000Z";

const room: RoomRecord = {
  id: "room1",
  ownerId: "u1",
  title: "Room",
  state: "created",
  maxParticipants: 5,
  createdAt: at,
  endedAt: null,
  endedBy: null,
};

const owner: RoomParticipantRecord = {
  roomId: "room1",
  userId: "u1",
  role: "owner",
  joinedAt: at,
  leftAt: null,
  leaveReason: null,
};

defineRoomRepositoryContractTests("Firestore unit fixture", () =>
  createFirestoreRoomRepository(roomFirestoreFixture().client),
);

describe("Firestore room boundaries and transactional requests", () => {
  it("refuses inconsistent stored owner and participant state", async () => {
    const f = roomFirestoreFixture();
    const repo = createFirestoreRoomRepository(f.client);
    await repo.create(room, owner);
    f.docs.set("rooms/room1", encodeRoom({ ...room, ownerId: "u2" }));
    await expect(repo.findById("room1")).rejects.toMatchObject({ code: "INVALID_STORED_DATA" });
  });
  it.each(["", ".", "..", "bad/path", "__reserved__", "a".repeat(129), "bad\nkey"])(
    "rejects unsafe paths before reads",
    async (id) => {
      const f = roomFirestoreFixture();
      const repo = createFirestoreRoomRepository(f.client);
      await expect(repo.findById(id)).rejects.toMatchObject({ code: "INVALID_ROOM_ID" });
      await expect(repo.joinParticipant("room1", id, at)).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(repo.leaveParticipant(id, "u1", at)).rejects.toMatchObject({
        code: "INVALID_ROOM_ID",
      });
      await expect(repo.endRoom(id, "u1", at)).rejects.toMatchObject({ code: "INVALID_ROOM_ID" });
      await expect(repo.listActiveByUserId(id)).rejects.toMatchObject({ code: "INVALID_USER_ID" });
      expect(f.reads).toEqual([]);
    },
  );

  it("rejects invalid timestamps and owner inputs before I/O", async () => {
    const f = roomFirestoreFixture();
    const repo = createFirestoreRoomRepository(f.client);
    await expect(repo.create(room, { ...owner, roomId: "other" })).rejects.toMatchObject({
      code: "INVALID_ROOM_DATA",
    });
    await expect(repo.create({ ...room, maxParticipants: 0 }, owner)).rejects.toMatchObject({
      code: "INVALID_ROOM_DATA",
    });
    await expect(repo.joinParticipant("room1", "u2", "bad")).rejects.toMatchObject({
      code: "INVALID_ROOM_TIMESTAMP",
    });
    await expect(repo.leaveParticipant("room1", "u2", "bad")).rejects.toMatchObject({
      code: "INVALID_ROOM_TIMESTAMP",
    });
    await expect(repo.endRoom("room1", "u1", "bad")).rejects.toMatchObject({
      code: "INVALID_ROOM_TIMESTAMP",
    });
    expect(f.reads).toEqual([]);
  });

  it("handles missing, repeated, ended and nonmember operations without creating records", async () => {
    const f = roomFirestoreFixture();
    const repo = createFirestoreRoomRepository(f.client);
    expect(await repo.findById("room1")).toBeNull();
    expect(await repo.joinParticipant("room1", "u2", at)).toEqual({
      ok: false,
      reason: "ROOM_NOT_FOUND",
    });
    expect(await repo.leaveParticipant("room1", "u2", at)).toEqual({
      ok: false,
      reason: "ROOM_NOT_FOUND",
    });
    expect(await repo.endRoom("room1", "u1", at)).toEqual({ ok: false, reason: "ROOM_NOT_FOUND" });
    await repo.create(room, owner);
    await repo.joinParticipant("room1", "u2", at);
    expect(await repo.joinParticipant("room1", "u2", at)).toMatchObject({ alreadyJoined: true });
    expect((await repo.create({ ...room, title: "Replacement" }, owner)).room.title).toBe("Room");
    expect(await repo.leaveParticipant("room1", "outsider", at)).toEqual({
      ok: false,
      reason: "NOT_ROOM_PARTICIPANT",
    });
    expect(await repo.leaveParticipant("room1", "u2", at, "blocked")).toMatchObject({
      ok: true,
      nextOwnerId: "u1",
    });
    expect(await repo.listActiveByUserId("u2")).toEqual([]);
    expect(await repo.listActiveByUserId("u1")).toHaveLength(1);
    await repo.endRoom("room1", "u1", at);
    expect(await repo.leaveParticipant("room1", "u1", at)).toEqual({
      ok: false,
      reason: "ROOM_ENDED",
    });
    expect(await repo.endRoom("room1", "u1", at)).toEqual({ ok: false, reason: "ROOM_ENDED" });
    expect(await repo.listActiveByUserId("u1")).toEqual([]);
  });

  it("reads both block directions inside the join transaction and refuses blocked or corrupt pairs", async () => {
    const f = roomFirestoreFixture();
    const repo = createFirestoreRoomRepository(f.client);
    await repo.create(room, owner);
    const path = `blocks/${makeBlockDocumentId("u1", "u2")}`;
    f.docs.set(path, { blocker_id: "u1", blocked_id: "u2", created_at: at });
    await expect(repo.joinParticipant("room1", "u2", at)).rejects.toMatchObject({
      code: "ROOM_BLOCKED_CONFLICT",
      status: 403,
    });
    expect(f.reads).toContain(`blocks/${makeBlockDocumentId("u2", "u1")}`);
    expect(f.docs.has("rooms/room1/participants/u2")).toBe(false);
    f.docs.set(path, { private_provider_error: "secret" });
    await expect(repo.joinParticipant("room1", "u2", at)).rejects.toMatchObject({
      code: "INVALID_STORED_DATA",
    });
    expect(f.docs.has("room_memberships/u2/rooms/room1")).toBe(false);
  });

  it("ignores stale pointers and rejects corrupt membership or participant storage", async () => {
    const f = roomFirestoreFixture();
    const repo = createFirestoreRoomRepository(f.client);
    await repo.create(room, owner);
    f.docs.set("room_memberships/outsider/rooms/room1", { room_id: "room1" });
    f.docs.set("room_memberships/u2/rooms/missing", { room_id: "missing" });
    expect(await repo.listActiveByUserId("outsider")).toEqual([]);
    expect(await repo.listActiveByUserId("u2")).toEqual([]);
    f.docs.set("room_memberships/u2/rooms/missing", { room_id: "different" });
    await expect(repo.listActiveByUserId("u2")).rejects.toMatchObject({
      code: "INVALID_STORED_DATA",
    });
    f.docs.set("rooms/room1/participants/corrupt", { role: "owner" });
    await expect(repo.findById("room1")).rejects.toMatchObject({ code: "INVALID_STORED_DATA" });
  });

  it("sanitizes provider failures without exposing raw messages", async () => {
    const f = roomFirestoreFixture();
    const repo = createFirestoreRoomRepository(f.client);
    vi.spyOn(f.client, "runTransaction").mockRejectedValue(new Error("private-provider-error"));
    await expect(repo.findById("room1")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(repo.create(room, owner)).rejects.not.toThrow("private-provider-error");
  });
});
