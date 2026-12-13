import { describe, expect, it } from "vitest";
import { createInMemoryRateLimiter } from "../../src/lib/rate-limiter.js";

describe("in-memory rate limiter", () => {
  it("tracks remaining quota within a window and resets after the window expires", async () => {
    let nowMs = 1_700_000_000_000;
    const limiter = createInMemoryRateLimiter({ clock: () => new Date(nowMs) });

    const first = await limiter.consume({
      scope: "auth",
      key: "user:alice",
      maxRequests: 2,
      windowSeconds: 60,
    });

    expect(first).toEqual({
      allowed: true,
      limit: 2,
      remaining: 1,
      resetAtEpochSeconds: 1_700_000_060,
    });

    nowMs += 10_000;

    const second = await limiter.consume({
      scope: "auth",
      key: "user:alice",
      maxRequests: 2,
      windowSeconds: 60,
    });

    expect(second).toEqual({
      allowed: true,
      limit: 2,
      remaining: 0,
      resetAtEpochSeconds: 1_700_000_060,
    });

    const blocked = await limiter.consume({
      scope: "auth",
      key: "user:alice",
      maxRequests: 2,
      windowSeconds: 60,
    });

    expect(blocked).toEqual({
      allowed: false,
      limit: 2,
      remaining: 0,
      retryAfterSeconds: 50,
      resetAtEpochSeconds: 1_700_000_060,
    });

    nowMs += 50_000;

    const reset = await limiter.consume({
      scope: "auth",
      key: "user:alice",
      maxRequests: 2,
      windowSeconds: 60,
    });

    expect(reset).toEqual({
      allowed: true,
      limit: 2,
      remaining: 1,
      resetAtEpochSeconds: 1_700_000_120,
    });
  });

  it("isolates buckets across scopes and keys and evicts expired entries at capacity", async () => {
    let nowMs = 1_700_000_000_000;

    const limiter = createInMemoryRateLimiter({
      clock: () => new Date(nowMs),
      maxEntries: 2,
    });

    await limiter.consume({ scope: "auth", key: "user:1", maxRequests: 1, windowSeconds: 10 });
    await limiter.consume({ scope: "reports", key: "user:1", maxRequests: 1, windowSeconds: 10 });

    expect(limiter.size()).toBe(2);

    nowMs += 15_000;

    await limiter.consume({ scope: "auth", key: "user:2", maxRequests: 1, windowSeconds: 10 });

    expect(limiter.size()).toBe(1);
  });
});
