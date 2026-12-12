import { describe, expect, it } from "vitest";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryRoomRepository } from "../../src/repositories/room-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import type { DomainEvent, UserRecord } from "../../src/types/domain.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

function makeVerifiedUser(id: string, displayName: string): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName,
    birthDate: "1999-05-15",
    isSuspended: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

describe("rooms safety, block eviction, and access control", () => {
  it("immediately evicts a blocked participant from a shared room and blocks joining when a conflict exists", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "An"),
      makeVerifiedUser("u2", "Binh"),
      makeVerifiedUser("u3", "Chi"),
    ]);

    const blocks = createInMemoryBlockRepository();
    const rooms = createInMemoryRoomRepository();
    const events: DomainEvent[] = [];

    const app = createTestApp({
      userRepository: users,
      blockRepository: blocks,
      roomRepository: rooms,
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => "room-safety-1",
      onEvent: (event) => {
        events.push(event);
      },
    });

    await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: "Phong an toan" }),
    });

    await app.request("/api/v1/rooms/room-safety-1/join", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    await app.request("/api/v1/rooms/room-safety-1/join", {
      method: "POST",
      headers: authHeaders("dev-u3"),
    });

    const blockRes = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-u2-in-room",
      },
      body: JSON.stringify({ userId: "u2" }),
    });

    expect(blockRes.status).toBe(200);

    const u2RoomsRes = await app.request("/api/v1/rooms", {
      headers: authHeaders("dev-u2"),
    });

    // SAFETY: 200 response returns the caller's active rooms list.
    const u2RoomsBody = (await u2RoomsRes.json()) as { rooms: unknown[] };

    expect(u2RoomsBody.rooms).toEqual([]);

    const roomRes = await app.request("/api/v1/rooms/room-safety-1", {
      headers: authHeaders("dev-u1"),
    });

    // SAFETY: 200 response returns the room details with active participants.
    const roomBody = (await roomRes.json()) as {
      room: { participantCount: number; participants: { userId: string }[] };
    };

    expect(roomBody.room.participantCount).toBe(2);
    expect(roomBody.room.participants.map((p) => p.userId)).toEqual(["u1", "u3"]);

    const blockedRead = await app.request("/api/v1/rooms/room-safety-1", {
      headers: authHeaders("dev-u2"),
    });

    expect(blockedRead.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const blockedReadBody = (await blockedRead.json()) as { error: { code: string } };

    expect(blockedReadBody.error.code).toBe("NOT_ROOM_PARTICIPANT");

    const evictionEvent = events.find(
      (event) => event.type === "room.participant.left" && event.reason === "blocked",
    );

    expect(evictionEvent).toBeDefined();

    if (evictionEvent?.type === "room.participant.left") {
      expect(evictionEvent.userId).toBe("u2");
      expect(evictionEvent.recipientIds.toSorted()).toEqual(["u1", "u3"]);
    }

    const rejoinBlocked = await app.request("/api/v1/rooms/room-safety-1/join", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    expect(rejoinBlocked.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const rejoinBody = (await rejoinBlocked.json()) as { error: { code: string } };

    expect(rejoinBody.error.code).toBe("ROOM_BLOCKED_CONFLICT");
  });

  it("transfers ownership if the room owner is blocked and evicted by a member", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Owner"),
      makeVerifiedUser("u2", "Member"),
    ]);

    const rooms = createInMemoryRoomRepository();

    const app = createTestApp({
      userRepository: users,
      roomRepository: rooms,
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => "room-owner-blocked",
    });

    await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    await app.request("/api/v1/rooms/room-owner-blocked/join", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u2"),
        "Content-Type": "application/json",
        "Idempotency-Key": "block-owner-u1",
      },
      body: JSON.stringify({ userId: "u1" }),
    });

    const roomRes = await app.request("/api/v1/rooms/room-owner-blocked", {
      headers: authHeaders("dev-u2"),
    });

    // SAFETY: 200 response returns the updated room details payload.
    const body = (await roomRes.json()) as {
      room: { ownerId: string; participantCount: number };
    };

    expect(body.room.ownerId).toBe("u2");
    expect(body.room.participantCount).toBe(1);
  });

  it("refuses unverified users and non-participants reading room state", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Verified"),
      {
        ...makeVerifiedUser("u-unverified", "New"),
        birthDate: null,
      },
      makeVerifiedUser("u-outsider", "Outsider"),
    ]);

    const rooms = createInMemoryRoomRepository();

    const app = createTestApp({
      userRepository: users,
      roomRepository: rooms,
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => "room-private",
    });

    await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    const unverifiedRes = await app.request("/api/v1/rooms", {
      headers: authHeaders("dev-u-unverified"),
    });

    expect(unverifiedRes.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const unverifiedBody = (await unverifiedRes.json()) as { error: { code: string } };

    expect(unverifiedBody.error.code).toBe("AGE_VERIFICATION_REQUIRED");

    const outsiderGet = await app.request("/api/v1/rooms/room-private", {
      headers: authHeaders("dev-u-outsider"),
    });

    expect(outsiderGet.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const outsiderBody = (await outsiderGet.json()) as { error: { code: string } };

    expect(outsiderBody.error.code).toBe("NOT_ROOM_PARTICIPANT");
  });
});
