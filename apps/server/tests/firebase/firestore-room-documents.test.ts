import { describe, expect, it } from "vitest";
import {
  decodeRoom,
  decodeRoomParticipant,
  encodeRoom,
  encodeRoomParticipant,
} from "../../src/repositories/firebase/room-documents.js";
import type { RoomParticipantRecord, RoomRecord } from "../../src/types/domain.js";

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

const participant: RoomParticipantRecord = {
  roomId: "room1",
  userId: "u1",
  role: "owner",
  joinedAt: at,
  leftAt: null,
  leaveReason: null,
};

describe("Firestore room storage mapping", () => {
  it("keeps physical fields snake_case and derives room/participant identity from document paths", () => {
    expect(encodeRoom(room)).toEqual({
      owner_id: "u1",
      title: "Room",
      state: "created",
      max_participants: 5,
      created_at: at,
      ended_at: null,
      ended_by: null,
    });
    expect(
      decodeRoom({
        id: "room1",
        exists: true,
        data: () => ({ ...encodeRoom(room), id: "forged", private_claim: "secret" }),
      }),
    ).toEqual(room);
    expect(
      decodeRoomParticipant("room1", {
        id: "u1",
        exists: true,
        data: () => ({ ...encodeRoomParticipant(participant), userId: "forged" }),
      }),
    ).toEqual(participant);
  });

  it("distinguishes absence from corrupt storage and clamps excessive stored capacity", () => {
    expect(decodeRoom({ id: "room1", exists: false, data: () => undefined })).toBeNull();
    expect(
      decodeRoomParticipant("room1", { id: "u1", exists: false, data: () => undefined }),
    ).toBeNull();
    expect(
      decodeRoom({
        id: "room1",
        exists: true,
        data: () => ({ ...encodeRoom(room), max_participants: 99 }),
      })?.maxParticipants,
    ).toBe(5);
    expect(() =>
      decodeRoom({
        id: "room1",
        exists: true,
        data: () => ({ title: "private-provider-content" }),
      }),
    ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA", status: 503 }));
    expect(() =>
      decodeRoomParticipant("room1", { id: "u1", exists: true, data: () => ({ role: "invalid" }) }),
    ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA" }));
  });

  it("rejects malformed writes and participant parent mismatches", () => {
    expect(() => encodeRoom({ ...room, createdAt: "bad" })).toThrow(
      expect.objectContaining({ code: "INVALID_ROOM_DATA" }),
    );
    expect(() => encodeRoomParticipant({ ...participant, joinedAt: "bad" })).toThrow(
      expect.objectContaining({ code: "INVALID_ROOM_PARTICIPANT_DATA" }),
    );
    expect(() =>
      decodeRoomParticipant("another", {
        id: "u1",
        exists: true,
        data: () => encodeRoomParticipant(participant),
      }),
    ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA" }));
  });
});
