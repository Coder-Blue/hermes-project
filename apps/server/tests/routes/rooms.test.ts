import { describe, expect, it } from "vitest";
import { createInMemoryProfileRepository } from "../../src/repositories/profile-repository.js";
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

describe("rooms routes lifecycle and capacity", () => {
  it("allows 5 participants, rejects the 6th with ROOM_FULL, and emits join/leave only to joined members", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "An"),
      makeVerifiedUser("u2", "Binh"),
      makeVerifiedUser("u3", "Chi"),
      makeVerifiedUser("u4", "Dung"),
      makeVerifiedUser("u5", "Em"),
      makeVerifiedUser("u6", "Giang"),
    ]);

    const profiles = createInMemoryProfileRepository();
    const rooms = createInMemoryRoomRepository();
    const events: DomainEvent[] = [];
    let nextId = 1;

    const app = createTestApp({
      userRepository: users,
      profileRepository: profiles,
      roomRepository: rooms,
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => `room-${nextId++}`,
      onEvent: (event) => {
        events.push(event);
      },
    });

    const createRes = await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: "Nhom cuoi tuan" }),
    });

    expect(createRes.status).toBe(201);

    // SAFETY: 201 response returns the newly created room payload.
    const createdBody = (await createRes.json()) as {
      room: { id: string; state: string; maxParticipants: number; participantCount: number };
    };

    expect(createdBody.room.id).toBe("room-1");
    expect(createdBody.room.state).toBe("created");
    expect(createdBody.room.maxParticipants).toBe(5);
    expect(createdBody.room.participantCount).toBe(1);

    for (const memberId of ["u2", "u3", "u4", "u5"]) {
      const joinRes = await app.request("/api/v1/rooms/room-1/join", {
        method: "POST",
        headers: authHeaders(`dev-${memberId}`),
      });

      expect(joinRes.status).toBe(200);
    }

    const activeRoomRes = await app.request("/api/v1/rooms/room-1", {
      headers: authHeaders("dev-u1"),
    });

    // SAFETY: 200 response returns the active room details payload.
    const activeRoomBody = (await activeRoomRes.json()) as {
      room: { state: string; participantCount: number };
    };

    expect(activeRoomBody.room.state).toBe("active");
    expect(activeRoomBody.room.participantCount).toBe(5);

    const sixthRes = await app.request("/api/v1/rooms/room-1/join", {
      method: "POST",
      headers: authHeaders("dev-u6"),
    });

    expect(sixthRes.status).toBe(409);

    // SAFETY: 409 response returns the standard error envelope.
    const sixthBody = (await sixthRes.json()) as { error: { code: string } };

    expect(sixthBody.error.code).toBe("ROOM_FULL");

    const joinEvents = events.filter((event) => event.type === "room.participant.joined");
    expect(joinEvents).toHaveLength(4);

    for (const event of joinEvents) {
      if (event.type === "room.participant.joined") {
        expect(event.recipientIds).not.toContain("u6");
      }
    }

    const leaveRes = await app.request("/api/v1/rooms/room-1/leave", {
      method: "POST",
      headers: authHeaders("dev-u3"),
    });

    expect(leaveRes.status).toBe(200);

    const leaveEvent = events.find((event) => event.type === "room.participant.left");
    expect(leaveEvent).toBeDefined();

    if (leaveEvent?.type === "room.participant.left") {
      expect(leaveEvent.recipientIds.toSorted()).toEqual(["u1", "u2", "u4", "u5"]);
      expect(leaveEvent.recipientIds).not.toContain("u3");
      expect(leaveEvent.recipientIds).not.toContain("u6");
    }
  });

  it("enforces owner-only end, transfers ownership when owner leaves, and rejects joining ended rooms", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Owner"),
      makeVerifiedUser("u2", "Second"),
      makeVerifiedUser("u3", "Third"),
    ]);

    const rooms = createInMemoryRoomRepository();

    const app = createTestApp({
      userRepository: users,
      roomRepository: rooms,
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => "room-owner-test",
    });

    await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    await app.request("/api/v1/rooms/room-owner-test/join", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    const forbiddenEnd = await app.request("/api/v1/rooms/room-owner-test/end", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    expect(forbiddenEnd.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const forbiddenBody = (await forbiddenEnd.json()) as { error: { code: string } };

    expect(forbiddenBody.error.code).toBe("NOT_ROOM_OWNER");

    const ownerLeave = await app.request("/api/v1/rooms/room-owner-test/leave", {
      method: "POST",
      headers: authHeaders("dev-u1"),
    });

    expect(ownerLeave.status).toBe(200);

    // SAFETY: 200 response returns the updated room after ownership transfer.
    const afterTransfer = (await ownerLeave.json()) as { room: { ownerId: string } };

    expect(afterTransfer.room.ownerId).toBe("u2");

    const validEnd = await app.request("/api/v1/rooms/room-owner-test/end", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    expect(validEnd.status).toBe(200);

    // SAFETY: 200 response returns the ended room payload.
    const endedBody = (await validEnd.json()) as { room: { state: string } };

    expect(endedBody.room.state).toBe("ended");

    const joinEnded = await app.request("/api/v1/rooms/room-owner-test/join", {
      method: "POST",
      headers: authHeaders("dev-u3"),
    });

    expect(joinEnded.status).toBe(409);

    // SAFETY: 409 response returns the standard error envelope.
    const joinEndedBody = (await joinEnded.json()) as { error: { code: string } };

    expect(joinEndedBody.error.code).toBe("ROOM_ENDED");
  });

  it("keeps a two-person room created, activates at three, and demotes after a leave", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Owner"),
      makeVerifiedUser("u2", "Second"),
      makeVerifiedUser("u3", "Third"),
    ]);

    const app = createTestApp({
      userRepository: users,
      roomRepository: createInMemoryRoomRepository(),
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => "room-three",
    });

    await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    await app.request("/api/v1/rooms/room-three/join", {
      method: "POST",
      headers: authHeaders("dev-u2"),
    });

    const twoPeople = await app.request("/api/v1/rooms/room-three", {
      headers: authHeaders("dev-u1"),
    });

    // SAFETY: 200 response returns the current room details payload.
    const twoPeopleBody = (await twoPeople.json()) as {
      room: { state: string; participantCount: number };
    };

    expect(twoPeopleBody.room.state).toBe("created");
    expect(twoPeopleBody.room.participantCount).toBe(2);

    await app.request("/api/v1/rooms/room-three/join", {
      method: "POST",
      headers: authHeaders("dev-u3"),
    });

    const threePeople = await app.request("/api/v1/rooms/room-three", {
      headers: authHeaders("dev-u1"),
    });

    // SAFETY: 200 response returns the current room details payload.
    const threePeopleBody = (await threePeople.json()) as { room: { state: string } };

    expect(threePeopleBody.room.state).toBe("active");

    const leaveRes = await app.request("/api/v1/rooms/room-three/leave", {
      method: "POST",
      headers: authHeaders("dev-u3"),
    });

    expect(leaveRes.status).toBe(200);

    const backToCreated = await app.request("/api/v1/rooms/room-three", {
      headers: authHeaders("dev-u1"),
    });

    // SAFETY: 200 response returns the current room details payload.
    const backToCreatedBody = (await backToCreated.json()) as {
      room: { state: string; participantCount: number };
    };

    expect(backToCreatedBody.room.state).toBe("created");
    expect(backToCreatedBody.room.participantCount).toBe(2);

    const leftMemberRead = await app.request("/api/v1/rooms/room-three", {
      headers: authHeaders("dev-u3"),
    });

    expect(leftMemberRead.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const leftMemberBody = (await leftMemberRead.json()) as { error: { code: string } };

    expect(leftMemberBody.error.code).toBe("NOT_ROOM_PARTICIPANT");
  });

  it("rejects a two-person capacity and maps missing or non-member refusals", async () => {
    const users = createInMemoryUserRepository([
      makeVerifiedUser("u1", "Owner"),
      makeVerifiedUser("u-outsider", "Outsider"),
      {
        ...makeVerifiedUser("u-unverified", "New"),
        birthDate: null,
      },
    ]);

    const app = createTestApp({
      userRepository: users,
      roomRepository: createInMemoryRoomRepository(),
      clock: () => new Date("2026-12-12T10:00:00.000Z"),
      idGenerator: () => "room-refusals",
    });

    const tooSmall = await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ maxParticipants: 2 }),
    });

    expect(tooSmall.status).toBe(400);

    // SAFETY: 400 response returns the standard error envelope.
    const tooSmallBody = (await tooSmall.json()) as { error: { code: string } };

    expect(tooSmallBody.error.code).toBe("VALIDATION_ERROR");

    const unverifiedCreate = await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u-unverified"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(unverifiedCreate.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const unverifiedBody = (await unverifiedCreate.json()) as { error: { code: string } };

    expect(unverifiedBody.error.code).toBe("AGE_VERIFICATION_REQUIRED");

    await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        ...authHeaders("dev-u1"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    for (const [method, path] of [
      ["GET", "/api/v1/rooms/missing"],
      ["POST", "/api/v1/rooms/missing/join"],
      ["POST", "/api/v1/rooms/missing/leave"],
      ["POST", "/api/v1/rooms/missing/end"],
    ] as const) {
      const response = await app.request(path, {
        method,
        headers: authHeaders("dev-u1"),
      });

      expect(response.status).toBe(404);

      // SAFETY: 404 response returns the standard error envelope.
      const body = (await response.json()) as { error: { code: string } };

      expect(body.error.code).toBe("ROOM_NOT_FOUND");
    }

    const outsiderLeave = await app.request("/api/v1/rooms/room-refusals/leave", {
      method: "POST",
      headers: authHeaders("dev-u-outsider"),
    });

    expect(outsiderLeave.status).toBe(403);

    // SAFETY: 403 response returns the standard error envelope.
    const outsiderLeaveBody = (await outsiderLeave.json()) as { error: { code: string } };

    expect(outsiderLeaveBody.error.code).toBe("NOT_ROOM_PARTICIPANT");
  });
});
