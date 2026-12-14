import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createIceServers, loadTurnConfig } from "../../src/lib/turn.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

const secret = "turn-test-secret-at-least-32-characters";

describe("TURN credentials", () => {
  it("returns STUN only when TURN is not configured", async () => {
    const config = loadTurnConfig({});
    const response = await createIceServers(config, "u-1", new Date("2026-01-01T00:00:00.000Z"));

    expect(response.iceServers).toEqual([{ urls: ["stun:stun.l.google.com:19302"] }]);
    expect(response.ttlSeconds).toBe(300);
    expect(response.expiresAt).toBe("2026-01-01T00:05:00.000Z");
  });

  it("creates short-lived coturn REST credentials", async () => {
    const config = loadTurnConfig({
      TURN_URLS: "turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349",
      TURN_SECRET: secret,
      TURN_TTL_SECONDS: "120",
    });

    const now = new Date("2026-01-01T00:00:00.000Z");
    const response = await createIceServers(config, "u-1", now);
    const turn = response.iceServers.find((server) => server.username !== undefined);
    const expiresAtSeconds = Math.floor(now.getTime() / 1000) + 120;

    const expectedCredential = createHmac("sha1", secret)
      .update(`${expiresAtSeconds}:u-1`)
      .digest("base64");

    expect(turn).toEqual({
      urls: ["turn:turn.example.com:3478?transport=udp", "turns:turn.example.com:5349"],
      username: `${expiresAtSeconds}:u-1`,
      credential: expectedCredential,
    });
    expect(response.expiresAt).toBe("2026-01-01T00:02:00.000Z");
  });

  it("keeps a STUN fallback when TURN is configured without STUN_URLS", async () => {
    const config = loadTurnConfig({
      TURN_URLS: "turn:turn.example.com:3478",
      TURN_SECRET: secret,
    });

    const response = await createIceServers(config, "u-1", new Date("2026-01-01T00:00:00.000Z"));

    expect(response.iceServers[0]).toEqual({ urls: ["stun:stun.l.google.com:19302"] });
    expect(response.iceServers[1]?.urls).toEqual(["turn:turn.example.com:3478"]);
  });

  it("uses Cloudflare TURN credentials when configured", async () => {
    const config = loadTurnConfig({
      TURN_PROVIDER: "cloudflare",
      TURN_KEY_ID: "key-1",
      TURN_KEY_API_TOKEN: "token-1",
      TURN_TTL_SECONDS: "120",
    });

    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          iceServers: [
            { urls: ["stun:stun.cloudflare.com:3478"] },
            {
              urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
              username: "cloudflare-user",
              credential: "cloudflare-credential",
            },
          ],
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );

    const now = new Date("2026-01-01T00:00:00.000Z");
    const response = await createIceServers(config, "u-1", now, fetchMock);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/keys/key-1/credentials/generate-ice-servers"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer token-1",
        }),
        body: JSON.stringify({ ttl: 120 }),
      }),
    );
    expect(response.iceServers[1]).toEqual({
      urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
      username: "cloudflare-user",
      credential: "cloudflare-credential",
    });
    expect(response.expiresAt).toBe("2026-01-01T00:02:00.000Z");
  });

  it("rejects incomplete Cloudflare TURN configuration", () => {
    expect(() => loadTurnConfig({ TURN_PROVIDER: "cloudflare" })).toThrow(
      "Cấu hình Cloudflare TURN chưa đầy đủ.",
    );
    expect(() => loadTurnConfig({ TURN_PROVIDER: "unknown" })).toThrow(
      "Nhà cung cấp TURN chưa hợp lệ.",
    );
  });

  it("rejects partial or invalid TURN configuration", () => {
    expect(() => loadTurnConfig({ TURN_URLS: "turn:turn.example.com:3478" })).toThrow(
      "Cấu hình máy chủ TURN chưa đầy đủ.",
    );
    expect(() =>
      loadTurnConfig({
        TURN_URLS: "https://not-turn.example.com",
        TURN_SECRET: secret,
      }),
    ).toThrow("Cấu hình máy chủ TURN chưa hợp lệ.");
    expect(() =>
      loadTurnConfig({
        TURN_URLS: "turn:turn.example.com:3478",
        TURN_SECRET: secret,
        TURN_TTL_SECONDS: "10",
      }),
    ).toThrow("Cấu hình thời hạn TURN chưa hợp lệ.");
  });

  it("serves the authenticated ICE endpoint", async () => {
    const app = createTestApp({
      turnUrls: "turn:turn.example.com:3478",
      turnSecret: secret,
    });

    const response = await app.request("/api/v1/realtime/ice", {
      headers: authHeaders("dev-u-1"),
    });

    expect(response.status).toBe(200);

    // SAFETY: the route returns the IceServersResponse JSON shape built by createIceServers.
    const body = (await response.json()) as {
      iceServers: Array<{ username?: string; credential?: string }>;
      ttlSeconds: number;
    };

    expect(body.ttlSeconds).toBe(300);
    expect(body.iceServers.some((server) => server.username?.endsWith(":u-1"))).toBe(true);

    const turn = body.iceServers.find((server) => server.username !== undefined);
    expect(turn?.credential).toEqual(expect.any(String));
    expect(turn?.credential?.length).toBeGreaterThan(0);
  });

  it("serves STUN only when TURN is absent", async () => {
    const app = createTestApp();

    const response = await app.request("/api/v1/realtime/ice", {
      headers: authHeaders("dev-u-1"),
    });

    expect(response.status).toBe(200);

    // SAFETY: the route returns the IceServersResponse JSON shape built by createIceServers.
    const body = (await response.json()) as {
      iceServers: Array<{ urls: string[] }>;
    };

    expect(body.iceServers).toEqual([{ urls: ["stun:stun.l.google.com:19302"] }]);
  });

  it("rejects an ICE request without a bearer token", async () => {
    const app = createTestApp();
    const response = await app.request("/api/v1/realtime/ice");

    expect(response.status).toBe(401);
  });
});
