import { describe, expect, it } from "vitest";
import type { RoomRepository } from "../../src/repositories/room-repository.js";
import type { RoomParticipantRecord, RoomRecord } from "../../src/types/domain.js";

function sampleRoom(overrides: Partial<RoomRecord> = {}): RoomRecord {
  return {
    id: "room-contract-1",
    ownerId: "u-1",
    title: "Contract Room",
    state: "created",
    maxParticipants: 5,
    createdAt: "2026-12-12T10:00:00.000Z",
    endedAt: null,
    endedBy: null,
    ...overrides,
  };
}

function ownerSeat(roomId: string, userId = "u-1"): RoomParticipantRecord {
  return {
    roomId,
    userId,
    role: "owner",
    joinedAt: "2026-12-12T10:00:00.000Z",
    leftAt: null,
    leaveReason: null,
  };
}

export function defineRoomRepositoryContractTests(
  label: string,
  createRepo: () => RoomRepository | Promise<RoomRepository>,
): void {
  describe(`${label} RoomRepository contract`, () => {
    it("creates a room, transitions to active at 3 participants, and rejects the 6th", async () => {
      const repo = await createRepo();

      const created = await repo.create(
        sampleRoom({ id: "r-1", maxParticipants: 99 }),
        ownerSeat("r-1", "u-1"),
      );

      expect(created.room.maxParticipants).toBe(5);
      expect(created.room.state).toBe("created");
      expect(created.participants).toHaveLength(1);

      const second = await repo.joinParticipant("r-1", "u-2", "2026-12-12T10:01:00.000Z");
      expect(second.ok).toBe(true);

      if (second.ok) {
        expect(second.room.state).toBe("created");
        expect(second.alreadyJoined).toBe(false);
      }

      const third = await repo.joinParticipant("r-1", "u-3", "2026-12-12T10:02:00.000Z");
      expect(third.ok).toBe(true);

      if (third.ok) {
        expect(third.room.state).toBe("active");
      }

      await repo.joinParticipant("r-1", "u-4", "2026-12-12T10:03:00.000Z");
      const fifth = await repo.joinParticipant("r-1", "u-5", "2026-12-12T10:04:00.000Z");
      expect(fifth.ok).toBe(true);

      const sixth = await repo.joinParticipant("r-1", "u-6", "2026-12-12T10:05:00.000Z");
      expect(sixth).toEqual({ ok: false, reason: "ROOM_FULL" });
    });

    it("transfers ownership when owner leaves and ends room when last participant leaves", async () => {
      const repo = await createRepo();
      await repo.create(sampleRoom({ id: "r-2" }), ownerSeat("r-2", "u-1"));
      await repo.joinParticipant("r-2", "u-2", "2026-12-12T10:01:00.000Z");
      await repo.joinParticipant("r-2", "u-3", "2026-12-12T10:02:00.000Z");

      const ownerLeaves = await repo.leaveParticipant("r-2", "u-1", "2026-12-12T10:03:00.000Z");
      expect(ownerLeaves.ok).toBe(true);

      if (ownerLeaves.ok) {
        expect(ownerLeaves.nextOwnerId).toBe("u-2");
        expect(ownerLeaves.room.ownerId).toBe("u-2");
        expect(ownerLeaves.room.state).toBe("created");
        expect(ownerLeaves.participants.find((p) => p.userId === "u-2")?.role).toBe("owner");
      }

      const memberLeaves = await repo.leaveParticipant("r-2", "u-2", "2026-12-12T10:04:00.000Z");
      expect(memberLeaves.ok).toBe(true);

      if (memberLeaves.ok) {
        expect(memberLeaves.room.state).toBe("created");
      }

      const lastLeaves = await repo.leaveParticipant("r-2", "u-3", "2026-12-12T10:05:00.000Z");
      expect(lastLeaves.ok).toBe(true);

      if (lastLeaves.ok) {
        expect(lastLeaves.room.state).toBe("ended");
        expect(lastLeaves.room.ownerId).toBeNull();
        expect(lastLeaves.nextOwnerId).toBeNull();
      }
    });

    it("enforces owner-only end and blocks joins on ended rooms", async () => {
      const repo = await createRepo();
      await repo.create(sampleRoom({ id: "r-3" }), ownerSeat("r-3", "u-1"));
      await repo.joinParticipant("r-3", "u-2", "2026-12-12T10:01:00.000Z");

      const nonOwnerEnd = await repo.endRoom("r-3", "u-2", "2026-12-12T10:02:00.000Z");
      expect(nonOwnerEnd).toEqual({ ok: false, reason: "NOT_ROOM_OWNER" });

      const ownerEnd = await repo.endRoom("r-3", "u-1", "2026-12-12T10:03:00.000Z");
      expect(ownerEnd.ok).toBe(true);

      if (ownerEnd.ok) {
        expect(ownerEnd.room.state).toBe("ended");
        expect(ownerEnd.evictedUserIds.toSorted()).toEqual(["u-1", "u-2"]);
      }

      const joinAfterEnd = await repo.joinParticipant("r-3", "u-3", "2026-12-12T10:04:00.000Z");
      expect(joinAfterEnd).toEqual({ ok: false, reason: "ROOM_ENDED" });
      expect(await repo.listActiveByUserId("u-1")).toEqual([]);
    });
  });
}
