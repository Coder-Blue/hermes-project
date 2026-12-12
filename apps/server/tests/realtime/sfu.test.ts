import { describe, expect, it } from "vitest";
import { createDevSfuTokenIssuer } from "../../src/realtime/sfu.js";

describe("development SFU token issuer", () => {
  it("mints opaque non-verifiable tokens with bounded TTL and no embedded room or user ids", async () => {
    const fixedNow = new Date("2026-12-12T10:00:00.000Z");

    const issuer = createDevSfuTokenIssuer({
      clock: () => fixedNow,
      defaultTtlSeconds: Number.NaN,
    });

    expect(issuer.provider).toBe("development");
    expect(issuer.verifiable).toBe(false);

    const defaultGrant = await issuer.issueRoomToken({
      roomId: "room-secret-42",
      userId: "user-secret-99",
      role: "owner",
    });

    expect(defaultGrant.ttlSeconds).toBe(300);
    expect(defaultGrant.expiresAt).toBe("2026-12-12T10:05:00.000Z");
    expect(defaultGrant.provider).toBe("development");
    expect(defaultGrant.verifiable).toBe(false);
    expect(defaultGrant.token).not.toContain("room-secret-42");
    expect(defaultGrant.token).not.toContain("user-secret-99");
    expect(defaultGrant.token).not.toMatch(/^sfu_/);
    expect(defaultGrant.token.length).toBeGreaterThanOrEqual(32);

    const lowClamped = await issuer.issueRoomToken({
      roomId: "room-1",
      userId: "u-1",
      role: "member",
      ttlSeconds: 5,
    });

    expect(lowClamped.ttlSeconds).toBe(30);

    const highClamped = await issuer.issueRoomToken({
      roomId: "room-1",
      userId: "u-1",
      role: "member",
      ttlSeconds: 9999,
    });

    expect(highClamped.ttlSeconds).toBe(900);
  });
});
