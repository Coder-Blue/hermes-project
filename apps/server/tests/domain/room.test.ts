import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROOM_MAX_PARTICIPANTS,
  MAX_ROOM_PARTICIPANTS,
  MIN_ROOM_PARTICIPANTS,
  evaluateRoomJoin,
  isActiveRoomParticipant,
  resolveEffectiveRoomCap,
  resolveRoomStateForParticipantCount,
  selectNextRoomOwner,
} from "../../src/domain/room.js";
import type { RoomParticipantRecord, RoomRecord } from "../../src/types/domain.js";

function makeRoom(overrides: Partial<RoomRecord> = {}): RoomRecord {
  return {
    id: "room-1",
    ownerId: "user-1",
    title: "Phong giao luu",
    state: "created",
    maxParticipants: DEFAULT_ROOM_MAX_PARTICIPANTS,
    createdAt: "2026-12-12T10:00:00.000Z",
    endedAt: null,
    endedBy: null,
    ...overrides,
  };
}

function makeParticipant(
  userId: string,
  overrides: Partial<RoomParticipantRecord> = {},
): RoomParticipantRecord {
  return {
    roomId: "room-1",
    userId,
    role: userId === "user-1" ? "owner" : "member",
    joinedAt: "2026-12-12T10:00:00.000Z",
    leftAt: null,
    leaveReason: null,
    ...overrides,
  };
}

describe("room domain", () => {
  it.each([
    { raw: 5, expected: 5 },
    { raw: 3, expected: 3 },
    { raw: 2, expected: MIN_ROOM_PARTICIPANTS },
    { raw: 1, expected: MIN_ROOM_PARTICIPANTS },
    { raw: 12, expected: MAX_ROOM_PARTICIPANTS },
    { raw: 999, expected: MAX_ROOM_PARTICIPANTS },
    { raw: 4.9, expected: 4 },
    { raw: 0, expected: 0 },
    { raw: -3, expected: 0 },
    { raw: Number.NaN, expected: 0 },
  ])("clamps stored maxParticipants $raw to $expected", ({ raw, expected }) => {
    expect(resolveEffectiveRoomCap(raw)).toBe(expected);
  });

  it.each([
    { state: "created" as const, count: 1, expected: "created" },
    { state: "created" as const, count: 2, expected: "created" },
    { state: "created" as const, count: MIN_ROOM_PARTICIPANTS, expected: "active" },
    { state: "active" as const, count: 5, expected: "active" },
    { state: "active" as const, count: 1, expected: "created" },
    { state: "active" as const, count: 2, expected: "created" },
    { state: "active" as const, count: 3, expected: "active" },
    { state: "ended" as const, count: 4, expected: "ended" },
  ])("resolves room state ($state, count=$count) -> $expected", ({ state, count, expected }) => {
    expect(resolveRoomStateForParticipantCount(state, count)).toBe(expected);
  });

  it("selects the earliest-joined active participant as next owner", () => {
    const leftOwner = makeParticipant("user-1", {
      joinedAt: "2026-12-12T10:00:00.000Z",
      leftAt: "2026-12-12T10:05:00.000Z",
      leaveReason: "left",
    });

    const participants = [
      leftOwner,
      makeParticipant("user-3", { joinedAt: "2026-12-12T10:02:00.000Z" }),
      makeParticipant("user-2", { joinedAt: "2026-12-12T10:01:00.000Z" }),
    ];

    expect(selectNextRoomOwner(participants)?.userId).toBe("user-2");
    expect(selectNextRoomOwner([leftOwner])).toBeNull();
  });

  it("evaluates join eligibility against state, active membership, and clamped cap", () => {
    const baseParticipants = [
      makeParticipant("user-1"),
      makeParticipant("user-2"),
      makeParticipant("user-3"),
      makeParticipant("user-4"),
      makeParticipant("user-5"),
    ];

    const overCappedRoom = makeRoom({ state: "active", maxParticipants: 10 });

    expect(
      evaluateRoomJoin({
        room: overCappedRoom,
        participants: baseParticipants,
        userId: "user-6",
      }),
    ).toEqual({ ok: false, reason: "ROOM_FULL" });

    expect(
      evaluateRoomJoin({
        room: overCappedRoom,
        participants: baseParticipants,
        userId: "user-3",
      }),
    ).toEqual({ ok: true, alreadyJoined: true });

    expect(
      evaluateRoomJoin({
        room: makeRoom({ state: "ended", endedAt: "2026-12-12T10:10:00.000Z", endedBy: "user-1" }),
        participants: [makeParticipant("user-1")],
        userId: "user-2",
      }),
    ).toEqual({ ok: false, reason: "ROOM_ENDED" });

    const formerMember = makeParticipant("user-5", {
      leftAt: "2026-12-12T10:03:00.000Z",
      leaveReason: "left",
    });

    const withFormerMember = [...baseParticipants.slice(0, 4), formerMember];

    expect(isActiveRoomParticipant(formerMember)).toBe(false);
    expect(
      evaluateRoomJoin({
        room: overCappedRoom,
        participants: withFormerMember,
        userId: "user-6",
      }),
    ).toEqual({ ok: true, alreadyJoined: false });
  });
});
