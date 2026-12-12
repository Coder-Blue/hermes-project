import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthPrincipal } from "../../src/domain/auth.js";
import { createIdempotencyStore } from "../../src/lib/idempotency.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryCallRepository } from "../../src/repositories/call-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { createCallService } from "../../src/services/call-service.js";
import type { DirectCallRecord, DomainEvent, UserRecord } from "../../src/types/domain.js";

function verifiedUser(id: string): UserRecord {
  return {
    id,
    email: `${id}@hermes.example`,
    phoneNumber: null,
    signInProvider: "google.com",
    displayName: `User ${id}`,
    birthDate: "1998-05-15",
    isSuspended: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function principal(uid: string): AuthPrincipal {
  return {
    uid,
    email: `${uid}@hermes.example`,
    phoneNumber: null,
    signInProvider: "google.com",
  };
}

async function createHarness(
  ringTimeoutSeconds = 10,
  fixedCallId?: string,
  initialCalls: readonly DirectCallRecord[] = [],
) {
  let nowMs = Date.parse("2026-12-12T10:00:00.000Z");
  let callCount = 0;

  const clock = () => new Date(nowMs);
  const users = createInMemoryUserRepository([verifiedUser("u-1"), verifiedUser("u-2")]);
  const friendships = createInMemoryFriendshipRepository();
  const calls = createInMemoryCallRepository(initialCalls);
  const events: DomainEvent[] = [];

  await friendships.createIfAbsent({
    id: "fr-u-1-u-2",
    userLow: "u-1",
    userHigh: "u-2",
    createdAt: "2026-12-10T00:00:00.000Z",
    removedAt: null,
  });

  const service = createCallService({
    users,
    friendships,
    blocks: createInMemoryBlockRepository(),
    calls,
    idempotency: createIdempotencyStore({ clock }),
    clock,
    idGenerator: () => {
      if (fixedCallId !== undefined) {
        return fixedCallId;
      }

      callCount += 1;

      return `call-${callCount}`;
    },
    ringTimeoutSeconds,
    onEvent(event) {
      events.push(event);
    },
  });

  return {
    service,
    calls,
    events,
    advanceSeconds(seconds: number) {
      nowMs += seconds * 1_000;
    },
  };
}

describe("call service ring timeout scheduling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sweeps an expired ringing call into missed on the timer and stops cleanly", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });

    const harness = await createHarness(10);

    const invited = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-timer",
    });

    expect(invited.ok).toBe(true);

    if (!invited.ok) {
      return;
    }

    harness.advanceSeconds(11);
    harness.service.startSweepTimer(1_000);
    await vi.advanceTimersByTimeAsync(1_000);

    const stored = await harness.calls.findById(invited.call.id);

    expect(stored?.state).toBe("missed");
    expect(stored?.endReason).toBe("missed");
    expect(harness.events.filter((event) => event.type === "call.missed")).toHaveLength(1);

    harness.service.stopSweepTimer();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(harness.events.filter((event) => event.type === "call.missed")).toHaveLength(1);
  });

  it("does not schedule a second sweep timer when asked twice", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });

    const harness = await createHarness(10);

    const invited = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-double-timer",
    });

    expect(invited.ok).toBe(true);

    if (!invited.ok) {
      return;
    }

    harness.advanceSeconds(11);
    harness.service.startSweepTimer(1_000);
    harness.service.startSweepTimer(1_000);
    await vi.advanceTimersByTimeAsync(1_000);

    expect(harness.events.filter((event) => event.type === "call.missed")).toHaveLength(1);

    harness.service.stopSweepTimer();
  });
});

describe("call service failure mapping", () => {
  it("returns CALL_MISSED for accept, decline, and end after the ring expires", async () => {
    const harness = await createHarness(10);

    const invited = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-late",
    });

    expect(invited.ok).toBe(true);

    if (!invited.ok) {
      return;
    }

    harness.advanceSeconds(11);

    expect(await harness.service.acceptCall(principal("u-2"), invited.call.id)).toEqual({
      ok: false,
      reason: "CALL_MISSED",
    });

    const second = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-late-2",
    });

    if (!second.ok) {
      throw new Error("second invite failed");
    }

    harness.advanceSeconds(11);

    expect(await harness.service.declineCall(principal("u-2"), second.call.id)).toEqual({
      ok: false,
      reason: "CALL_MISSED",
    });

    const third = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-late-3",
    });

    if (!third.ok) {
      throw new Error("third invite failed");
    }

    harness.advanceSeconds(11);

    expect(await harness.service.endCall(principal("u-1"), third.call.id)).toEqual({
      ok: false,
      reason: "CALL_MISSED",
    });
  });

  it("reports an id collision as CALL_ALREADY_EXISTS instead of CALLEE_BUSY", async () => {
    const harness = await createHarness(10, "call-fixed");

    const first = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-collision",
    });

    expect(first.ok).toBe(true);

    if (!first.ok) {
      return;
    }

    await harness.service.endCall(principal("u-1"), first.call.id);

    // The harness id generator is deterministic, so the next call reuses call-1.
    const second = await harness.service.inviteCall(principal("u-1"), {
      calleeId: "u-2",
      idempotencyKey: "invite-collision-2",
    });

    expect(second).toEqual({ ok: false, reason: "CALL_ALREADY_EXISTS" });
  });

  it("uses the current time when a corrupt ring expiry is expired", async () => {
    const corruptCall: DirectCallRecord = {
      id: "call-corrupt",
      callerId: "u-1",
      calleeId: "u-2",
      state: "ringing",
      createdAt: "2026-12-12T09:59:00.000Z",
      ringExpiresAt: "not-a-timestamp",
      acceptedAt: null,
      endedAt: null,
      endedBy: null,
      endReason: null,
    };

    const harness = await createHarness(10, undefined, [corruptCall]);
    const active = await harness.service.getActiveCall(principal("u-1"));

    expect(active).toEqual({ ok: true, call: null });

    const missedEvent = harness.events.find((event) => event.type === "call.missed");

    expect(missedEvent?.occurredAt).toBe("2026-12-12T10:00:00.000Z");
  });
});
