import { describe, expect, it } from "vitest";
import { computeRequestFingerprint, createIdempotencyStore } from "../../src/lib/idempotency.js";

const fixedClock = () => new Date("2026-06-01T00:00:00.000Z");

describe("IdempotencyStore", () => {
  it("replays identical payloads, shares in-flight execution, and rejects reused keys with different payloads", async () => {
    const store = createIdempotencyStore({ clock: fixedClock });

    let calls = 0;

    const first = await store.execute({
      scope: "spark.decision",
      actorId: "u1",
      key: "key-1",
      payload: { sessionId: "s1", decision: "accept" },
      async run() {
        calls += 1;

        return { ok: true, count: calls };
      },
    });

    expect(first).toEqual({ ok: true, value: { ok: true, count: 1 }, replayed: false });

    const replay = await store.execute({
      scope: "spark.decision",
      actorId: "u1",
      key: "key-1",
      payload: { decision: "accept", sessionId: "s1", ignored: undefined },
      async run() {
        calls += 1;

        return { ok: true, count: calls };
      },
    });

    expect(replay).toEqual({ ok: true, value: { ok: true, count: 1 }, replayed: true });
    expect(calls).toBe(1);

    const conflict = await store.execute({
      scope: "spark.decision",
      actorId: "u1",
      key: "key-1",
      payload: { sessionId: "s1", decision: "decline" },
      async run() {
        calls += 1;

        return { ok: true, count: calls };
      },
    });

    expect(conflict).toEqual({ ok: false, reason: "IDEMPOTENCY_KEY_REUSED" });
    expect(calls).toBe(1);

    // Concurrent calls with the same key share execution; mismatched payload fails immediately
    let releaseGate: (() => void) | undefined;

    const gate = new Promise<void>((resolve) => {
      releaseGate = resolve;
    });

    let inflightCalls = 0;

    const p1 = store.execute({
      scope: "spark.decision",
      actorId: "u1",
      key: "inflight-key",
      payload: { sessionId: "s2", decision: "accept" },
      async run() {
        inflightCalls += 1;
        await gate;

        return { done: true };
      },
    });

    const p2 = store.execute({
      scope: "spark.decision",
      actorId: "u1",
      key: "inflight-key",
      payload: { sessionId: "s2", decision: "accept" },
      async run() {
        inflightCalls += 1;

        return { done: false };
      },
    });

    const pConflict = await store.execute({
      scope: "spark.decision",
      actorId: "u1",
      key: "inflight-key",
      payload: { sessionId: "s2", decision: "decline" },
      async run() {
        return { done: false };
      },
    });

    expect(pConflict).toEqual({ ok: false, reason: "IDEMPOTENCY_KEY_REUSED" });

    releaseGate?.();

    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1).toEqual({ ok: true, value: { done: true }, replayed: false });
    expect(r2).toEqual({ ok: true, value: { done: true }, replayed: true });
    expect(inflightCalls).toBe(1);
  });

  it("expires entries past TTL, bounds store size, and recovers safely from corrupt entries", async () => {
    let nowMs = Date.parse("2026-06-01T00:00:00.000Z");

    const store = createIdempotencyStore({
      clock: () => new Date(nowMs),
      ttlMs: 10_000,
      maxEntries: 2,
    });

    await store.execute({
      scope: "test",
      actorId: "u1",
      key: "k1",
      payload: { v: 1 },
      async run() {
        return "r1";
      },
    });

    await store.execute({
      scope: "test",
      actorId: "u1",
      key: "k2",
      payload: { v: 2 },
      async run() {
        return "r2";
      },
    });

    await store.execute({
      scope: "test",
      actorId: "u1",
      key: "k3",
      payload: { v: 3 },
      async run() {
        return "r3";
      },
    });

    expect(store.size()).toBe(2);

    nowMs += 15_000;

    const afterTtl = await store.execute({
      scope: "test",
      actorId: "u1",
      key: "k3",
      payload: { v: 3 },
      async run() {
        return "r3-fresh";
      },
    });

    expect(afterTtl).toEqual({ ok: true, value: "r3-fresh", replayed: false });

    const fp = computeRequestFingerprint({ v: 99 });
    store.seedCorruptEntry("test", "u1", "corrupt-key", fp);

    const recovered = await store.execute({
      scope: "test",
      actorId: "u1",
      key: "corrupt-key",
      payload: { v: 99 },
      async run() {
        return "recovered";
      },
    });

    expect(recovered).toEqual({ ok: true, value: "recovered", replayed: false });
  });
});
