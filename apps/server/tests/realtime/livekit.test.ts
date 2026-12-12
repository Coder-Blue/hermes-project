import { AccessToken, ServerError, TokenVerifier } from "livekit-server-sdk";
import { describe, expect, it, vi } from "vitest";
import { createLiveKitController } from "../../src/realtime/livekit.js";
import type { LiveKitRoomService } from "../../src/types/livekit.js";
import type { DomainEvent } from "../../src/types/domain.js";
import type { SfuTokenIssueInput } from "../../src/types/services.js";

const config = {
  url: "wss://hermes-test.livekit.cloud",
  apiKey: "test-livekit-key",
  apiSecret: "test-only-livekit-secret-at-least-thirty-two-characters",
};

const at = "2026-12-12T10:00:00.000Z";
const input: SfuTokenIssueInput = { roomId: "room-1", userId: "user-1", role: "member" };

const left: DomainEvent = {
  type: "room.participant.left",
  roomId: "room-1",
  userId: "user-1",
  reason: "blocked",
  nextOwnerId: "owner",
  recipientIds: ["owner"],
  occurredAt: at,
};

const ended: DomainEvent = {
  type: "room.ended",
  roomId: "room-1",
  endedBy: "owner",
  recipientIds: ["owner"],
  occurredAt: at,
};

function fixture() {
  const rooms: LiveKitRoomService = {
    createRoom: vi.fn(async (options) => ({ name: options.name, maxParticipants: 5 })),
    removeParticipant: vi.fn(async () => {}),
    deleteRoom: vi.fn(async () => {}),
  };

  return { rooms, controller: createLiveKitController(config, rooms) };
}

describe("LiveKit Cloud room token controller", () => {
  it("embeds a five-person room configuration without recording or agent dispatch", async () => {
    const grant = await fixture().controller.issueRoomToken(input);
    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(grant.token);
    expect(claims.roomConfig).toMatchObject({ name: "room-1", maxParticipants: 5 });
    expect(claims.roomConfig?.egress).toBeUndefined();
    expect(claims.roomConfig?.agents ?? []).toEqual([]);
  });

  it("signs the JWT before awaiting provider work so concurrent revocation covers its not-before claim", async () => {
    const f = fixture();
    const operations: string[] = [];
    const original = AccessToken.prototype.toJwt;
    vi.spyOn(AccessToken.prototype, "toJwt").mockImplementation(async function (this: AccessToken) {
      operations.push("sign");

      return original.call(this);
    });
    vi.mocked(f.rooms.createRoom).mockImplementation(async (options) => {
      operations.push("provider");

      return { name: options.name, maxParticipants: 5 };
    });
    await f.controller.issueRoomToken(input);
    expect(operations).toEqual(["sign", "provider"]);
  });

  it("never returns a token that expired during provider work", async () => {
    vi.useFakeTimers();

    try {
      const started = new Date("2026-12-12T10:00:00.000Z");
      vi.setSystemTime(started);
      const f = fixture();
      vi.mocked(f.rooms.createRoom).mockImplementation(async (options) => {
        vi.setSystemTime(new Date(started.getTime() + 31_000));

        return { name: options.name, maxParticipants: 5 };
      });
      await expect(
        f.controller.issueRoomToken({ ...input, ttlSeconds: 30 }).then(() => "unexpected token"),
      ).rejects.toMatchObject({ code: "LIVEKIT_UNAVAILABLE", status: 503 });
    } finally {
      vi.useRealTimers();
    }
  });
  it("signs actual verifiable identity-scoped room tokens with least privilege", async () => {
    const f = fixture();
    const grant = await f.controller.issueRoomToken(input);
    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(grant.token);
    expect(grant).toMatchObject({
      provider: "livekit",
      verifiable: true,
      ttlSeconds: 300,
      serverUrl: config.url,
    });
    expect(claims.sub).toBe("user-1");
    expect(claims.iss).toBe(config.apiKey);
    expect(claims.video).toMatchObject({
      room: "room-1",
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: ["camera", "microphone"],
      roomCreate: false,
      roomList: false,
      roomRecord: false,
      roomAdmin: false,
      ingressAdmin: false,
      hidden: false,
      recorder: false,
      agent: false,
      canUpdateOwnMetadata: false,
    });
    expect(claims.exp).toBeDefined();
    expect(claims.nbf).toBeDefined();
    expect((claims.exp ?? 0) - (claims.nbf ?? 0)).toBe(300);
    expect(grant.expiresAt).toBe(new Date((claims.exp ?? 0) * 1000).toISOString());
    expect(f.rooms.createRoom).toHaveBeenCalledWith({ name: "room-1", maxParticipants: 5 });
    await expect(
      new TokenVerifier(
        config.apiKey,
        "wrong-signing-secret-at-least-thirty-two-characters",
      ).verify(grant.token),
    ).rejects.toThrow();
  });

  it("does not grant SFU administration to a Hermes room owner and isolates other identities/rooms", async () => {
    const f = fixture();

    const grant = await f.controller.issueRoomToken({
      ...input,
      role: "owner",
      roomId: "room-2",
      userId: "owner",
    });

    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(grant.token);
    expect(claims.sub).toBe("owner");
    expect(claims.video).toMatchObject({ room: "room-2", roomAdmin: false });
  });

  it.each([
    [1, 30],
    [30, 30],
    [60.9, 60],
    [300, 300],
    [900, 300],
  ])("bounds requested TTL %s to %s seconds", async (requested, expected) => {
    const grant = await fixture().controller.issueRoomToken({ ...input, ttlSeconds: requested });
    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(grant.token);
    expect(grant.ttlSeconds).toBe(expected);
    expect((claims.exp ?? 0) - (claims.nbf ?? 0)).toBe(expected);
  });

  it.each([
    "",
    ".",
    "..",
    "bad/path",
    "bad\\path",
    "bad\nkey",
    "x".repeat(129),
    " room-1",
    "user-1 ",
  ])("rejects invalid room/user identifiers before provider I/O: %s", async (id) => {
    const f = fixture();
    await expect(
      f.controller.issueRoomToken({ ...input, roomId: id }).then(() => "unexpected token"),
    ).rejects.toMatchObject({
      status: 400,
      code: "INVALID_SFU_REQUEST",
    });
    await expect(
      f.controller.issueRoomToken({ ...input, userId: id }).then(() => "unexpected token"),
    ).rejects.toMatchObject({
      status: 400,
      code: "INVALID_SFU_REQUEST",
    });
    expect(f.rooms.createRoom).not.toHaveBeenCalled();
  });

  it("validates runtime role and nonfinite TTL before provider I/O", async () => {
    const f = fixture();
    const malicious = { ...input };
    Object.defineProperty(malicious, "role", { value: "admin" });
    await expect(f.controller.issueRoomToken(malicious)).rejects.toMatchObject({
      code: "INVALID_SFU_REQUEST",
    });
    await expect(
      f.controller.issueRoomToken({ ...input, ttlSeconds: Number.NaN }),
    ).rejects.toMatchObject({ code: "INVALID_SFU_REQUEST" });
    await expect(
      f.controller.issueRoomToken({ ...input, ttlSeconds: Number.POSITIVE_INFINITY }),
    ).rejects.toMatchObject({ code: "INVALID_SFU_REQUEST" });
    expect(f.rooms.createRoom).not.toHaveBeenCalled();
  });

  it.each([0, 2, 6])("fails closed for an unsafe provider room cap %s", async (maxParticipants) => {
    const f = fixture();
    vi.mocked(f.rooms.createRoom).mockResolvedValue({ name: "room-1", maxParticipants });
    await expect(f.controller.issueRoomToken(input)).rejects.toMatchObject({
      status: 503,
      code: "LIVEKIT_UNAVAILABLE",
    });
  });

  it("fails closed for a mismatched provider room and sanitizes provider failures", async () => {
    const f = fixture();
    vi.mocked(f.rooms.createRoom).mockResolvedValue({ name: "different-room", maxParticipants: 5 });
    await expect(f.controller.issueRoomToken(input)).rejects.toMatchObject({
      code: "LIVEKIT_UNAVAILABLE",
    });
    vi.mocked(f.rooms.createRoom).mockRejectedValue(new Error("private-provider-details"));
    await expect(f.controller.issueRoomToken(input)).rejects.toMatchObject({
      code: "LIVEKIT_UNAVAILABLE",
      status: 503,
    });
    await expect(f.controller.issueRoomToken(input)).rejects.not.toThrow(
      "private-provider-details",
    );
  });
});

describe("LiveKit Cloud room lifecycle", () => {
  it("revokes every unique ended-room recipient before deleting the room", async () => {
    const f = fixture();
    const operations: string[] = [];
    vi.mocked(f.rooms.removeParticipant).mockImplementation(async (_room, identity, options) => {
      operations.push(`revoke:${identity}`);
      expect(options?.revokeTokenTs).toBeGreaterThan(BigInt(Math.floor(Date.now() / 1000)));
    });
    vi.mocked(f.rooms.deleteRoom).mockImplementation(async () => {
      operations.push("delete");
    });
    await f.controller.handleDomainEvent({
      ...ended,
      recipientIds: ["owner", "user-1", "user-2", "owner"],
    });
    expect(operations).toEqual(["revoke:owner", "revoke:user-1", "revoke:user-2", "delete"]);
  });

  it("does not delete the room if any recipient revocation fails", async () => {
    const f = fixture();
    vi.mocked(f.rooms.removeParticipant).mockRejectedValue(new Error("private-provider-detail"));
    await expect(f.controller.handleDomainEvent(ended)).rejects.toMatchObject({
      code: "LIVEKIT_UNAVAILABLE",
      status: 503,
    });
    expect(f.rooms.deleteRoom).not.toHaveBeenCalled();
  });
  it("revokes fresh cached tokens with an explicit future cutoff when a participant leaves or is blocked", async () => {
    const f = fixture();
    const lower = BigInt(Math.floor(Date.now() / 1000) + 30);
    await f.controller.handleDomainEvent(left);
    const upper = BigInt(Math.floor(Date.now() / 1000) + 30);
    const args = vi.mocked(f.rooms.removeParticipant).mock.calls[0];
    expect(args?.slice(0, 2)).toEqual(["room-1", "user-1"]);
    expect(args?.[2]?.revokeTokenTs).toBeGreaterThanOrEqual(lower);
    expect(args?.[2]?.revokeTokenTs).toBeLessThanOrEqual(upper);
  });

  it("deletes ended rooms and ignores unrelated events", async () => {
    const f = fixture();
    await f.controller.handleDomainEvent(ended);
    expect(f.rooms.removeParticipant).toHaveBeenCalledTimes(1);
    expect(f.rooms.deleteRoom).toHaveBeenCalledWith("room-1");
    vi.mocked(f.rooms.removeParticipant).mockClear();
    await f.controller.handleDomainEvent({
      type: "friend.removed",
      friendshipId: "friend",
      userIds: ["user-1", "user-2"],
      removedBy: "user-1",
      reason: "blocked",
      occurredAt: at,
    });
    expect(f.rooms.removeParticipant).not.toHaveBeenCalled();
    expect(f.rooms.deleteRoom).toHaveBeenCalledTimes(1);
  });

  it("treats typed not-found lifecycle responses idempotently but preserves other failures", async () => {
    const f = fixture();
    const absent = new ServerError("not found", "private-details", 404, "not_found");
    vi.mocked(f.rooms.removeParticipant).mockRejectedValue(absent);
    vi.mocked(f.rooms.deleteRoom).mockRejectedValue(absent);
    await expect(f.controller.handleDomainEvent(left)).resolves.toBeUndefined();
    await expect(f.controller.handleDomainEvent(ended)).resolves.toBeUndefined();
    vi.mocked(f.rooms.removeParticipant).mockRejectedValue(
      new ServerError("denied", "private-details", 403, "permission_denied"),
    );
    await expect(f.controller.handleDomainEvent(left)).rejects.toMatchObject({
      code: "LIVEKIT_UNAVAILABLE",
      status: 503,
    });
    vi.mocked(f.rooms.deleteRoom).mockRejectedValue(new Error("private-details"));
    await expect(f.controller.handleDomainEvent(ended)).rejects.not.toThrow("private-details");
  });
});
