import type { CallEndReason, CallState, DirectCallRecord } from "../types/domain.js";

export type { CallEndReason, CallState, DirectCallRecord };

export const CALL_STATES = ["ringing", "accepted", "declined", "missed", "ended"] as const;
export const ACTIVE_CALL_STATES = ["ringing", "accepted"] as const;
export const DEFAULT_CALL_RING_TIMEOUT_SECONDS = 30;

export type CallInviteEvaluation =
  | { ok: true }
  | {
      ok: false;
      reason: "CANNOT_CALL_SELF" | "PAIR_BLOCKED" | "NOT_FRIENDS" | "CALLER_BUSY" | "CALLEE_BUSY";
    };

export type CallAcceptEvaluation =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "NOT_CALL_CALLEE"
        | "CALL_MISSED"
        | "CALL_NOT_RINGING"
        | "PAIR_BLOCKED"
        | "FRIENDSHIP_INACTIVE";
    };

export type CallDeclineEvaluation =
  | { ok: true }
  | {
      ok: false;
      reason: "NOT_CALL_CALLEE" | "CALL_MISSED" | "CALL_NOT_RINGING" | "PAIR_BLOCKED";
    };

export type CallEndEvaluation =
  | { ok: true; endReason: Extract<CallEndReason, "completed" | "cancelled" | "blocked"> }
  | {
      ok: false;
      reason: "NOT_CALL_PARTICIPANT" | "CALL_MISSED" | "CALL_ALREADY_ENDED";
    };

export function isActiveCallState(state: CallState): boolean {
  return state === "ringing" || state === "accepted";
}

export function isActiveCall(call: DirectCallRecord): boolean {
  return isActiveCallState(call.state);
}

export function isCallParticipant(call: DirectCallRecord, userId: string): boolean {
  return call.callerId === userId || call.calleeId === userId;
}

export function computeCallRingExpiry(now: Date, ringTimeoutSeconds: number): string {
  const safeSeconds = Math.max(1, Math.trunc(ringTimeoutSeconds));
  const expiresAtMs = now.getTime() + safeSeconds * 1_000;

  return new Date(expiresAtMs).toISOString();
}

export function isCallRingExpired(call: DirectCallRecord, nowMs: number): boolean {
  if (call.state !== "ringing") {
    return false;
  }

  const expiresAtMs = Date.parse(call.ringExpiresAt);

  // A corrupt ring expiry must not keep a call ringing forever and blocking
  // both participants from new calls.
  if (Number.isNaN(expiresAtMs)) {
    return true;
  }

  return expiresAtMs <= nowMs;
}

export function evaluateCallInvite(params: {
  callerId: string;
  calleeId: string;
  isBlocked: boolean;
  isFriend: boolean;
  callerActiveCall: DirectCallRecord | null;
  calleeActiveCall: DirectCallRecord | null;
}): CallInviteEvaluation {
  if (params.callerId === params.calleeId) {
    return { ok: false, reason: "CANNOT_CALL_SELF" };
  }

  if (params.isBlocked) {
    return { ok: false, reason: "PAIR_BLOCKED" };
  }

  if (!params.isFriend) {
    return { ok: false, reason: "NOT_FRIENDS" };
  }

  if (params.callerActiveCall !== null && isActiveCall(params.callerActiveCall)) {
    return { ok: false, reason: "CALLER_BUSY" };
  }

  if (params.calleeActiveCall !== null && isActiveCall(params.calleeActiveCall)) {
    return { ok: false, reason: "CALLEE_BUSY" };
  }

  return { ok: true };
}

export function evaluateCallAccept(params: {
  call: DirectCallRecord;
  actorId: string;
  nowMs: number;
  isBlocked: boolean;
  isFriend: boolean;
}): CallAcceptEvaluation {
  const { call, actorId, nowMs, isBlocked, isFriend } = params;

  if (call.calleeId !== actorId) {
    return { ok: false, reason: "NOT_CALL_CALLEE" };
  }

  if (isCallRingExpired(call, nowMs)) {
    return { ok: false, reason: "CALL_MISSED" };
  }

  if (call.state !== "ringing") {
    return { ok: false, reason: "CALL_NOT_RINGING" };
  }

  if (isBlocked) {
    return { ok: false, reason: "PAIR_BLOCKED" };
  }

  if (!isFriend) {
    return { ok: false, reason: "FRIENDSHIP_INACTIVE" };
  }

  return { ok: true };
}

export function evaluateCallDecline(params: {
  call: DirectCallRecord;
  actorId: string;
  nowMs: number;
  isBlocked: boolean;
}): CallDeclineEvaluation {
  const { call, actorId, nowMs, isBlocked } = params;

  if (call.calleeId !== actorId) {
    return { ok: false, reason: "NOT_CALL_CALLEE" };
  }

  if (isCallRingExpired(call, nowMs)) {
    return { ok: false, reason: "CALL_MISSED" };
  }

  if (call.state !== "ringing") {
    return { ok: false, reason: "CALL_NOT_RINGING" };
  }

  if (isBlocked) {
    return { ok: false, reason: "PAIR_BLOCKED" };
  }

  return { ok: true };
}

export function evaluateCallEnd(params: {
  call: DirectCallRecord;
  actorId: string;
  nowMs: number;
  isBlocked: boolean;
}): CallEndEvaluation {
  const { call, actorId, nowMs, isBlocked } = params;

  if (!isCallParticipant(call, actorId)) {
    return { ok: false, reason: "NOT_CALL_PARTICIPANT" };
  }

  if (isCallRingExpired(call, nowMs)) {
    return { ok: false, reason: "CALL_MISSED" };
  }

  if (!isActiveCall(call)) {
    return { ok: false, reason: "CALL_ALREADY_ENDED" };
  }

  const endReason = isBlocked ? "blocked" : call.state === "ringing" ? "cancelled" : "completed";

  return { ok: true, endReason };
}
