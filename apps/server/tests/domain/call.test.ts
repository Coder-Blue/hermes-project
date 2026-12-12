import { describe, expect, it } from "vitest";
import {
  type DirectCallRecord,
  computeCallRingExpiry,
  evaluateCallAccept,
  evaluateCallDecline,
  evaluateCallEnd,
  evaluateCallInvite,
  isActiveCall,
  isCallParticipant,
  isCallRingExpired,
} from "../../src/domain/call.js";
import { authorizeCallSignal } from "../../src/domain/realtime.js";

function sampleCall(overrides: Partial<DirectCallRecord> = {}): DirectCallRecord {
  return {
    id: "call-1",
    callerId: "u-1",
    calleeId: "u-2",
    state: "ringing",
    createdAt: "2026-12-12T10:00:00.000Z",
    ringExpiresAt: "2026-12-12T10:00:30.000Z",
    acceptedAt: null,
    endedAt: null,
    endedBy: null,
    endReason: null,
    ...overrides,
  };
}

describe("direct call domain rules", () => {
  it("computes ring expiry and detects timeout boundaries", () => {
    const start = new Date("2026-12-12T10:00:00.000Z");
    expect(computeCallRingExpiry(start, 30)).toBe("2026-12-12T10:00:30.000Z");
    expect(computeCallRingExpiry(start, 0)).toBe("2026-12-12T10:00:01.000Z");

    const ringing = sampleCall();
    expect(isActiveCall(ringing)).toBe(true);
    expect(isCallParticipant(ringing, "u-1")).toBe(true);
    expect(isCallParticipant(ringing, "u-2")).toBe(true);
    expect(isCallParticipant(ringing, "u-3")).toBe(false);

    expect(isCallRingExpired(ringing, Date.parse("2026-12-12T10:00:29.999Z"))).toBe(false);
    expect(isCallRingExpired(ringing, Date.parse("2026-12-12T10:00:30.000Z"))).toBe(true);

    const invalidExpiry = sampleCall({ ringExpiresAt: "not-a-timestamp" });
    expect(isCallRingExpired(invalidExpiry, Date.parse("2026-12-12T10:05:00.000Z"))).toBe(false);

    const accepted = sampleCall({ state: "accepted" });
    expect(isCallRingExpired(accepted, Date.parse("2026-12-12T10:05:00.000Z"))).toBe(false);
  });

  it("evaluates call invite preconditions in priority order", () => {
    expect(
      evaluateCallInvite({
        callerId: "u-1",
        calleeId: "u-1",
        isBlocked: false,
        isFriend: true,
        callerActiveCall: null,
        calleeActiveCall: null,
      }),
    ).toEqual({ ok: false, reason: "CANNOT_CALL_SELF" });

    expect(
      evaluateCallInvite({
        callerId: "u-1",
        calleeId: "u-2",
        isBlocked: true,
        isFriend: true,
        callerActiveCall: null,
        calleeActiveCall: null,
      }),
    ).toEqual({ ok: false, reason: "PAIR_BLOCKED" });

    expect(
      evaluateCallInvite({
        callerId: "u-1",
        calleeId: "u-2",
        isBlocked: false,
        isFriend: false,
        callerActiveCall: null,
        calleeActiveCall: null,
      }),
    ).toEqual({ ok: false, reason: "NOT_FRIENDS" });

    expect(
      evaluateCallInvite({
        callerId: "u-1",
        calleeId: "u-2",
        isBlocked: false,
        isFriend: true,
        callerActiveCall: sampleCall({ id: "busy-caller" }),
        calleeActiveCall: null,
      }),
    ).toEqual({ ok: false, reason: "CALLER_BUSY" });

    expect(
      evaluateCallInvite({
        callerId: "u-1",
        calleeId: "u-2",
        isBlocked: false,
        isFriend: true,
        callerActiveCall: null,
        calleeActiveCall: sampleCall({ id: "busy-callee", callerId: "u-2", calleeId: "u-3" }),
      }),
    ).toEqual({ ok: false, reason: "CALLEE_BUSY" });

    expect(
      evaluateCallInvite({
        callerId: "u-1",
        calleeId: "u-2",
        isBlocked: false,
        isFriend: true,
        callerActiveCall: null,
        calleeActiveCall: null,
      }),
    ).toEqual({ ok: true });
  });

  it("evaluates accept, decline, and end state transitions and refusals", () => {
    const beforeExpiry = Date.parse("2026-12-12T10:00:10.000Z");
    const afterExpiry = Date.parse("2026-12-12T10:00:31.000Z");
    const ringing = sampleCall();

    expect(
      evaluateCallAccept({
        call: ringing,
        actorId: "u-1",
        nowMs: beforeExpiry,
        isBlocked: false,
        isFriend: true,
      }),
    ).toEqual({ ok: false, reason: "NOT_CALL_CALLEE" });

    expect(
      evaluateCallAccept({
        call: ringing,
        actorId: "u-2",
        nowMs: afterExpiry,
        isBlocked: false,
        isFriend: true,
      }),
    ).toEqual({ ok: false, reason: "CALL_MISSED" });

    expect(
      evaluateCallAccept({
        call: sampleCall({ state: "ended" }),
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: false,
        isFriend: true,
      }),
    ).toEqual({ ok: false, reason: "CALL_NOT_RINGING" });

    expect(
      evaluateCallAccept({
        call: ringing,
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: true,
        isFriend: true,
      }),
    ).toEqual({ ok: false, reason: "PAIR_BLOCKED" });

    expect(
      evaluateCallAccept({
        call: ringing,
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: false,
        isFriend: false,
      }),
    ).toEqual({ ok: false, reason: "FRIENDSHIP_INACTIVE" });

    expect(
      evaluateCallAccept({
        call: ringing,
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: false,
        isFriend: true,
      }),
    ).toEqual({ ok: true });

    expect(
      evaluateCallDecline({
        call: ringing,
        actorId: "u-1",
        nowMs: beforeExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: false, reason: "NOT_CALL_CALLEE" });

    expect(
      evaluateCallDecline({
        call: ringing,
        actorId: "u-2",
        nowMs: afterExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: false, reason: "CALL_MISSED" });

    expect(
      evaluateCallDecline({
        call: sampleCall({ state: "accepted" }),
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: false, reason: "CALL_NOT_RINGING" });

    expect(
      evaluateCallDecline({
        call: ringing,
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: true,
      }),
    ).toEqual({ ok: false, reason: "PAIR_BLOCKED" });

    expect(
      evaluateCallDecline({
        call: ringing,
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: true });

    expect(
      evaluateCallEnd({
        call: ringing,
        actorId: "outsider",
        nowMs: beforeExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: false, reason: "NOT_CALL_PARTICIPANT" });

    expect(
      evaluateCallEnd({
        call: ringing,
        actorId: "u-1",
        nowMs: afterExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: false, reason: "CALL_MISSED" });

    expect(
      evaluateCallEnd({
        call: sampleCall({ state: "ended" }),
        actorId: "u-1",
        nowMs: beforeExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: false, reason: "CALL_ALREADY_ENDED" });

    expect(
      evaluateCallEnd({
        call: ringing,
        actorId: "u-1",
        nowMs: beforeExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: true, endReason: "cancelled" });

    expect(
      evaluateCallEnd({
        call: sampleCall({ state: "accepted" }),
        actorId: "u-2",
        nowMs: afterExpiry,
        isBlocked: false,
      }),
    ).toEqual({ ok: true, endReason: "completed" });

    expect(
      evaluateCallEnd({
        call: sampleCall({ state: "accepted" }),
        actorId: "u-2",
        nowMs: beforeExpiry,
        isBlocked: true,
      }),
    ).toEqual({ ok: true, endReason: "blocked" });
  });

  it("authorizes WebRTC signaling only for accepted direct calls between participants", () => {
    expect(
      authorizeCallSignal({
        call: null,
        senderId: "u-1",
        toUserId: "u-2",
      }),
    ).toEqual({ ok: false, code: "CALL_NOT_FOUND" });

    expect(
      authorizeCallSignal({
        call: sampleCall({ state: "ringing" }),
        senderId: "u-1",
        toUserId: "u-2",
      }),
    ).toEqual({ ok: false, code: "CALL_NOT_ACTIVE" });

    const accepted = sampleCall({ state: "accepted" });

    expect(
      authorizeCallSignal({
        call: accepted,
        senderId: "u-1",
        toUserId: "outsider",
      }),
    ).toEqual({ ok: false, code: "NOT_CALL_PARTICIPANT" });

    expect(
      authorizeCallSignal({
        call: accepted,
        senderId: "u-2",
        toUserId: "u-1",
      }),
    ).toEqual({ ok: true });
  });
});
