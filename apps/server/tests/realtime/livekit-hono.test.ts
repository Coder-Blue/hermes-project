import { Room, RoomServiceClient, TokenVerifier } from "livekit-server-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as v from "valibot";
import { createApp } from "../../src/app.js";
import { createUserFromPrincipal } from "../../src/domain/user.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";

const source = {
  NODE_ENV: "test",
  ALLOW_DEV_AUTH: "false",
  LIVEKIT_URL: "wss://hermes-test.livekit.cloud",
  LIVEKIT_API_KEY: "APItestonlykey",
  LIVEKIT_API_SECRET: "test-only-secret-at-least-thirty-two-characters",
};

const GrantSchema = v.object({
  grant: v.object({
    token: v.string(),
    serverUrl: v.string(),
    provider: v.string(),
    verifiable: v.boolean(),
    expiresAt: v.string(),
  }),
});

function createHarness() {
  const users = ["u1", "u2", "u3"].map((uid) => ({
    ...createUserFromPrincipal(
      { uid, email: null, phoneNumber: null, signInProvider: "password" },
      "2026-12-12T10:00:00.000Z",
    ),
    birthDate: "1998-01-01",
  }));

  return createApp({
    envSource: source,
    tokenVerifier: {
      async verifyIdToken(token) {
        return users.some((user) => user.id === token)
          ? { uid: token, email: null, phoneNumber: null, signInProvider: "password" }
          : null;
      },
    },
    userRepository: createInMemoryUserRepository(users),
    idGenerator: () => "livekit-room",
  });
}

async function post(
  app: ReturnType<typeof createHarness>,
  path: string,
  uid: string,
  body?: string,
) {
  const init: RequestInit = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${uid}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
  };

  if (body !== undefined) {
    init.body = body;
  }

  return app.request(path, init);
}

beforeEach(() => {
  vi.spyOn(RoomServiceClient.prototype, "createRoom").mockResolvedValue(
    new Room({ name: "livekit-room", maxParticipants: 5 }),
  );
  vi.spyOn(RoomServiceClient.prototype, "removeParticipant").mockResolvedValue(undefined);
  vi.spyOn(RoomServiceClient.prototype, "deleteRoom").mockResolvedValue(undefined);
});

describe("LiveKit Cloud selection through the Hono composition", () => {
  it("selects the real signer from server env and returns a verifiable scoped JWT with the public URL", async () => {
    const app = createHarness();
    expect(
      (await post(app, "/api/v1/rooms", "u1", JSON.stringify({ title: "Phòng thử nghiệm" })))
        .status,
    ).toBe(201);
    const response = await post(app, "/api/v1/rooms/livekit-room/sfu-token", "u1");
    expect(response.status).toBe(200);
    const { grant } = v.parse(GrantSchema, await response.json());
    expect(grant).toMatchObject({
      serverUrl: source.LIVEKIT_URL,
      provider: "livekit",
      verifiable: true,
    });

    const claims = await new TokenVerifier(
      source.LIVEKIT_API_KEY,
      source.LIVEKIT_API_SECRET,
    ).verify(grant.token);

    expect(claims).toMatchObject({ sub: "u1", video: { room: "livekit-room", roomJoin: true } });
    expect(new Date(grant.expiresAt).getTime()).toBe(Number(claims.exp) * 1000);
    expect(JSON.stringify(grant)).not.toContain(source.LIVEKIT_API_SECRET);
  });

  it("authorizes membership before provider calls and revokes on block/leave and room end", async () => {
    const app = createHarness();
    expect(
      (await post(app, "/api/v1/rooms", "u1", JSON.stringify({ title: "Phòng thử nghiệm" })))
        .status,
    ).toBe(201);
    expect((await post(app, "/api/v1/rooms/livekit-room/sfu-token", "u3")).status).toBe(403);
    expect(RoomServiceClient.prototype.createRoom).not.toHaveBeenCalled();
    expect((await post(app, "/api/v1/rooms/livekit-room/join", "u2")).status).toBe(200);
    expect(
      (await post(app, "/api/v1/friends/blocks", "u1", JSON.stringify({ userId: "u2" }))).status,
    ).toBe(200);
    expect(RoomServiceClient.prototype.removeParticipant).toHaveBeenCalledWith(
      "livekit-room",
      "u2",
      expect.objectContaining({ revokeTokenTs: expect.any(BigInt) }),
    );
    expect((await post(app, "/api/v1/rooms/livekit-room/end", "u1")).status).toBe(200);
    expect(RoomServiceClient.prototype.deleteRoom).toHaveBeenCalledWith("livekit-room");
  });

  it("returns safe errors when LiveKit is unavailable and does not log provider details", async () => {
    vi.spyOn(RoomServiceClient.prototype, "createRoom").mockRejectedValue(
      new Error(`private-provider-details ${source.LIVEKIT_API_SECRET}`),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createHarness();
    expect(
      (await post(app, "/api/v1/rooms", "u1", JSON.stringify({ title: "Phòng thử nghiệm" })))
        .status,
    ).toBe(201);
    const response = await post(app, "/api/v1/rooms/livekit-room/sfu-token", "u1");
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toMatchObject({ error: { code: "LIVEKIT_UNAVAILABLE" } });
    const output = JSON.stringify([body, warn.mock.calls, error.mock.calls]);
    expect(output).not.toContain(source.LIVEKIT_API_SECRET);
    expect(output).not.toContain("private-provider-details");
  });

  it("keeps a block successful when LiveKit token revocation fails", async () => {
    vi.spyOn(RoomServiceClient.prototype, "removeParticipant").mockRejectedValue(
      new Error(`revoke failed ${source.LIVEKIT_API_SECRET}`),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createHarness();

    expect(
      (await post(app, "/api/v1/rooms", "u1", JSON.stringify({ title: "Phòng thử nghiệm" })))
        .status,
    ).toBe(201);
    expect((await post(app, "/api/v1/rooms/livekit-room/join", "u2")).status).toBe(200);

    const block = await post(app, "/api/v1/friends/blocks", "u1", JSON.stringify({ userId: "u2" }));

    expect(block.status).toBe(200);

    const room = await app.request("/api/v1/rooms/livekit-room", {
      headers: { Authorization: "Bearer u1" },
    });

    const roomBody = await room.json();

    expect(JSON.stringify(roomBody)).toContain('"participantCount":1');
    const output = JSON.stringify([warn.mock.calls, error.mock.calls]);
    expect(output).not.toContain(source.LIVEKIT_API_SECRET);
    expect(output).not.toContain("revoke failed");
  });

  it("keeps a room end successful when LiveKit room deletion fails", async () => {
    vi.spyOn(RoomServiceClient.prototype, "deleteRoom").mockRejectedValue(
      new Error(`delete failed ${source.LIVEKIT_API_SECRET}`),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createHarness();

    expect(
      (await post(app, "/api/v1/rooms", "u1", JSON.stringify({ title: "Phòng thử nghiệm" })))
        .status,
    ).toBe(201);
    expect((await post(app, "/api/v1/rooms/livekit-room/join", "u2")).status).toBe(200);

    const end = await post(app, "/api/v1/rooms/livekit-room/end", "u1");

    expect(end.status).toBe(200);
    expect(await end.json()).toMatchObject({ room: { state: "ended" } });
  });
});
