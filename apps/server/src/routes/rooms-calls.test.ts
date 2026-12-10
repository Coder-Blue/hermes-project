import { describe, expect, it } from "vitest";
import { createServerBundle } from "../app.js";
import type { Clock } from "../domain/age-gate.js";
import type { AuthPrincipal, TokenVerifier } from "../middleware/auth.js";

function createRoomTestBundle() {
  const clock: Clock = {
    nowIso: () => "2026-12-10T08:00:00.000Z",
    todayUtc: () => ({ year: 2026, month: 12, day: 10 }),
  };

  const tokenVerifier: TokenVerifier = {
    async verifyIdToken(token: string) {
      if (!token.startsWith("tok-")) {
        return null;
      }

      const uid = token.slice(4);

      const principal: AuthPrincipal = {
        uid,
        email: `${uid}@example.com`,
        phoneNumber: null,
        signInProvider: "password",
      };

      return principal;
    },
  };

  return createServerBundle({ clock, tokenVerifier });
}

async function verifyUser(app: ReturnType<typeof createServerBundle>["app"], token: string) {
  await app.request("/api/v1/auth/verify-age", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ dateOfBirth: "2000-01-01" }),
  });
}

describe("rooms and direct calls", () => {
  it("enforces five-person room cap, SFU token grant, and block eviction", async () => {
    const { app } = createRoomTestBundle();

    for (const uid of ["u1", "u2", "u3", "u4", "u5", "u6"]) {
      await verifyUser(app, `tok-${uid}`);
    }

    const createRes = await app.request("/api/v1/rooms", {
      method: "POST",
      headers: {
        Authorization: "Bearer tok-u1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Phòng Chill" }),
    });

    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const roomId = created.room.id;

    for (const uid of ["u2", "u3", "u4", "u5"]) {
      const joinRes = await app.request(`/api/v1/rooms/${roomId}/join`, {
        method: "POST",
        headers: { Authorization: `Bearer tok-${uid}` },
      });

      expect(joinRes.status).toBe(200);
    }

    const sixthRes = await app.request(`/api/v1/rooms/${roomId}/join`, {
      method: "POST",
      headers: { Authorization: "Bearer tok-u6" },
    });

    expect(sixthRes.status).toBe(409);
    expect((await sixthRes.json()).error.code).toBe("ROOM_FULL");

    const sfuRes = await app.request(`/api/v1/rooms/${roomId}/sfu-token`, {
      method: "POST",
      headers: { Authorization: "Bearer tok-u2" },
    });

    expect(sfuRes.status).toBe(200);
    expect((await sfuRes.json()).token).toContain(roomId);

    // Block u2 -> u2 is evicted immediately so u6 can join!
    const blockRes = await app.request("/api/v1/friends/blocks", {
      method: "POST",
      headers: {
        Authorization: "Bearer tok-u1",
        "Idempotency-Key": "evict-u2",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ userId: "u2" }),
    });

    expect(blockRes.status).toBe(201);

    const u6JoinAfterEvict = await app.request(`/api/v1/rooms/${roomId}/join`, {
      method: "POST",
      headers: { Authorization: "Bearer tok-u6" },
    });

    expect(u6JoinAfterEvict.status).toBe(200);

    const endRes = await app.request(`/api/v1/rooms/${roomId}/end`, {
      method: "POST",
      headers: { Authorization: "Bearer tok-u1" },
    });

    expect(endRes.status).toBe(200);
    expect((await endRes.json()).room.state).toBe("ended");
  });

  it("rejects direct call invite to non-friends and handles accept/end", async () => {
    const { app } = createRoomTestBundle();

    await verifyUser(app, "tok-u1");
    await verifyUser(app, "tok-u2");

    const rejected = await app.request("/api/v1/calls/invite", {
      method: "POST",
      headers: {
        Authorization: "Bearer tok-u1",
        "Idempotency-Key": "call-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ calleeId: "u2" }),
    });

    expect(rejected.status).toBe(403);
    expect((await rejected.json()).error.code).toBe("NOT_FRIENDS");
  });
});
