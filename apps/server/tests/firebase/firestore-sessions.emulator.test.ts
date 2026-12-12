import { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as v from "valibot";
import { createApp } from "../../src/app.js";
import { createUserFromPrincipal } from "../../src/domain/user.js";
import { createDevSfuTokenIssuer } from "../../src/realtime/sfu.js";
import { createFirestoreBlockRepository } from "../../src/repositories/firebase/block-repository.js";
import { createFirestoreCallRepository } from "../../src/repositories/firebase/call-repository.js";
import { createFirestoreFriendshipRepository } from "../../src/repositories/firebase/friendship-repository.js";
import { createFirestoreRoomRepository } from "../../src/repositories/firebase/room-repository.js";
import { createFirestoreUserRepository } from "../../src/repositories/firebase/user-repository.js";
import type { DomainEvent } from "../../src/types/domain.js";
import type { SfuTokenIssuer } from "../../src/types/services.js";
import { authHeaders } from "../support/helpers.js";

const RoomResponseSchema = v.object({ room: v.object({ id: v.string() }) });
const CallResponseSchema = v.object({ call: v.object({ id: v.string() }) });
const nowIso = "2026-12-12T10:00:00.000Z";
let db: Firestore;
let events: DomainEvent[];

function app(sfuTokenIssuer: SfuTokenIssuer | null = null) {
  return createApp({
    envSource: { NODE_ENV: "test", ALLOW_DEV_AUTH: "true", CALL_RING_TIMEOUT_SECONDS: "30" },
    userRepository: createFirestoreUserRepository(db),
    friendshipRepository: createFirestoreFriendshipRepository(db),
    blockRepository: createFirestoreBlockRepository(db),
    roomRepository: createFirestoreRoomRepository(db),
    callRepository: createFirestoreCallRepository(db),
    sfuTokenIssuer,
    clock: () => new Date(nowIso),
    onEvent: (event) => {
      events.push(event);
    },
  });
}

async function post(
  target: ReturnType<typeof app>,
  path: string,
  uid: string,
  body?: { title?: string; maxParticipants?: number; calleeId?: string; userId?: string },
) {
  const headers = {
    ...authHeaders(`dev-${uid}`),
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  };

  const request: RequestInit = { method: "POST", headers };

  if (body !== undefined) {
    request.body = JSON.stringify(body);
  }

  return target.request(path, request);
}

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f8-http-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  const reset = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f8-http-tests/documents",
    { method: "DELETE" },
  );

  expect(reset.status).toBe(200);
  events = [];
  const users = createFirestoreUserRepository(db);

  for (const id of ["u1", "u2", "u3", "u4", "u5", "u6"]) {
    const user = createUserFromPrincipal(
      { uid: id, email: null, phoneNumber: null, signInProvider: "password" },
      nowIso,
    );

    expect(await users.save({ ...user, birthDate: "1998-01-01", displayName: id })).toEqual({
      ok: true,
    });
  }

  const friendships = createFirestoreFriendshipRepository(db);

  for (const [userLow, userHigh] of [
    ["u1", "u2"],
    ["u1", "u3"],
    ["u2", "u3"],
  ] as const) {
    await friendships.createIfAbsent({
      id: `${userLow}:${userHigh}`,
      userLow,
      userHigh,
      createdAt: nowIso,
      removedAt: null,
    });
  }
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

describe("F8 M6/M8 HTTP flows with injected Firestore persistence", () => {
  it("enforces the cap across app instances and evicts a blocked participant in the block request", async () => {
    const owner = app();

    const created = await post(owner, "/api/v1/rooms", "u1", {
      title: "Phòng thử nghiệm",
      maxParticipants: 5,
    });

    expect(created.status).toBe(201);

    const {
      room: { id },
    } = v.parse(RoomResponseSchema, await created.json());

    const joins = await Promise.all(
      ["u2", "u3", "u4", "u5", "u6"].map((uid) => post(app(), `/api/v1/rooms/${id}/join`, uid)),
    );

    expect(joins.filter((response) => response.status === 200)).toHaveLength(4);
    expect(joins.filter((response) => response.status === 409)).toHaveLength(1);
    const rooms = createFirestoreRoomRepository(db);
    const before = await rooms.findById(id);
    const active = before?.participants.filter((participant) => participant.leftAt === null) ?? [];
    expect(active).toHaveLength(5);
    const blocked = active.find((participant) => participant.userId !== "u1");

    if (blocked === undefined) {
      throw new Error("Expected a non-owner participant");
    }

    const response = await post(owner, "/api/v1/friends/blocks", "u1", { userId: blocked.userId });
    expect(response.status).toBe(200);
    expect(await rooms.listActiveByUserId(blocked.userId)).toEqual([]);
    const stored = await rooms.findById(id);
    expect(
      stored?.participants.find((participant) => participant.userId === blocked.userId),
    ).toMatchObject({ leftAt: nowIso, leaveReason: "blocked" });

    const denied = await app().request(`/api/v1/rooms/${id}`, {
      headers: authHeaders(`dev-${blocked.userId}`),
    });

    expect(denied.status).toBe(403);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "room.participant.left",
        userId: blocked.userId,
        reason: "blocked",
      }),
    );
  });

  it("persists calls across app instances, reserves both users, and ends calls on block", async () => {
    const invite = await post(app(), "/api/v1/calls", "u1", { calleeId: "u2" });
    expect(invite.status).toBe(201);

    const {
      call: { id },
    } = v.parse(CallResponseSchema, await invite.json());

    const busy = await post(app(), "/api/v1/calls", "u3", { calleeId: "u2" });
    expect(busy.status).toBe(409);
    expect(await busy.json()).toMatchObject({ error: { code: "CALLEE_BUSY" } });
    expect(
      (await app().request(`/api/v1/calls/${id}`, { headers: authHeaders("dev-u3") })).status,
    ).toBe(403);
    expect((await post(app(), `/api/v1/calls/${id}/accept`, "u1")).status).toBe(403);
    expect((await post(app(), `/api/v1/calls/${id}/accept`, "u2")).status).toBe(200);
    const calls = createFirestoreCallRepository(db);
    expect(await calls.findActiveByUserId("u1")).toMatchObject({ id, state: "accepted" });
    expect((await post(app(), `/api/v1/calls/${id}/end`, "u2")).status).toBe(200);
    expect(await calls.findActiveByUserId("u1")).toBeNull();
    expect(await calls.findActiveByUserId("u2")).toBeNull();
    const next = await post(app(), "/api/v1/calls", "u1", { calleeId: "u3" });
    expect(next.status).toBe(201);
    const nextId = v.parse(CallResponseSchema, await next.json()).call.id;
    expect((await post(app(), "/api/v1/friends/blocks", "u1", { userId: "u3" })).status).toBe(200);
    expect(await calls.findById(nextId)).toMatchObject({ state: "ended", endReason: "blocked" });
    expect(await calls.findActiveByUserId("u3")).toBeNull();
  });

  it("fails closed for SFU grants until a real provider is configured", async () => {
    const target = app();
    const created = await post(target, "/api/v1/rooms", "u1", { title: "Phòng nhóm" });
    expect(created.status).toBe(201);

    const {
      room: { id },
    } = v.parse(RoomResponseSchema, await created.json());

    expect((await post(target, `/api/v1/rooms/${id}/join`, "u2")).status).toBe(200);
    expect((await post(target, `/api/v1/rooms/${id}/join`, "u3")).status).toBe(200);
    const unconfigured = await post(app(), `/api/v1/rooms/${id}/sfu-token`, "u1");
    expect(unconfigured.status).toBe(503);
    expect(await unconfigured.json()).toMatchObject({ error: { code: "SFU_NOT_CONFIGURED" } });
    const configured = app(createDevSfuTokenIssuer({ clock: () => new Date(nowIso) }));
    expect((await post(configured, `/api/v1/rooms/${id}/sfu-token`, "u6")).status).toBe(403);
  });
});
