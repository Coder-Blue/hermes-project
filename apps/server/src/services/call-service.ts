import type { AuthPrincipal } from "../domain/auth.js";
import {
  DEFAULT_CALL_RING_TIMEOUT_SECONDS,
  type DirectCallRecord,
  computeCallRingExpiry,
  evaluateCallAccept,
  evaluateCallDecline,
  evaluateCallEnd,
  evaluateCallInvite,
  isCallParticipant,
  isCallRingExpired,
} from "../domain/call.js";
import { logger } from "../lib/logger.js";
import { resolveEligibleUser } from "./eligibility.js";
import type { CallEndReason, DirectCallRecord as CallRecord } from "../types/domain.js";
import type {
  CallFailureReason,
  CallMutationResult,
  CallService,
  CallServiceDependencies,
  GetActiveCallResult,
} from "../types/call-services.js";

export type {
  CallFailureReason,
  CallMutationResult,
  CallService,
  CallServiceDependencies,
  GetActiveCallResult,
};

export function createCallService(deps: CallServiceDependencies): CallService {
  const ringTimeoutSeconds = deps.ringTimeoutSeconds ?? DEFAULT_CALL_RING_TIMEOUT_SECONDS;
  let sweepTimer: ReturnType<typeof setInterval> | null = null;

  async function emitCallEvent(
    type: "call.invited" | "call.accepted" | "call.declined" | "call.missed" | "call.ended",
    call: CallRecord,
    occurredAt: string,
  ): Promise<void> {
    if (deps.onEvent === undefined) {
      return;
    }

    await deps.onEvent({
      type,
      call,
      recipientIds: [call.callerId, call.calleeId],
      occurredAt,
    });
  }

  async function expireIfTimedOut(call: CallRecord, nowMs: number): Promise<CallRecord> {
    if (!isCallRingExpired(call, nowMs)) {
      return call;
    }

    const missedAt = Number.isNaN(Date.parse(call.ringExpiresAt))
      ? new Date(nowMs).toISOString()
      : call.ringExpiresAt;

    const transition = await deps.calls.transitionState({
      callId: call.id,
      expectedStates: ["ringing"],
      nextState: "missed",
      endedAt: missedAt,
      endedBy: null,
      endReason: "missed",
    });

    if (!transition.ok) {
      const latest = await deps.calls.findById(call.id);

      return latest ?? call;
    }

    await emitCallEvent("call.missed", transition.call, missedAt);

    return transition.call;
  }

  async function isActiveFriendship(userA: string, userB: string): Promise<boolean> {
    const friendship = await deps.friendships.findByUsers(userA, userB);

    return friendship !== null && friendship.removedAt === null;
  }

  async function runExpiredCallSweep(): Promise<number> {
    const now = deps.clock();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const expired = await deps.calls.listRingingExpiredBefore(nowIso);
    let missedCount = 0;

    for (const call of expired) {
      const updated = await expireIfTimedOut(call, nowMs);

      if (updated.state === "missed") {
        missedCount += 1;
      }
    }

    return missedCount;
  }

  return {
    async getActiveCall(principal: AuthPrincipal): Promise<GetActiveCallResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const active = await deps.calls.findActiveByUserId(uid);

      if (active === null) {
        return { ok: true, call: null };
      }

      const checked = await expireIfTimedOut(active, deps.clock().getTime());

      if (checked.state === "missed") {
        return { ok: true, call: null };
      }

      return { ok: true, call: checked };
    },

    async getCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.calls.findById(callId);

      if (existing === null) {
        return { ok: false, reason: "CALL_NOT_FOUND" };
      }

      if (!isCallParticipant(existing, uid)) {
        return { ok: false, reason: "NOT_CALL_PARTICIPANT" };
      }

      const checked = await expireIfTimedOut(existing, deps.clock().getTime());

      return { ok: true, call: checked };
    },

    async inviteCall(
      principal: AuthPrincipal,
      params: { calleeId: string; idempotencyKey: string },
    ): Promise<CallMutationResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (params.calleeId === uid) {
        return { ok: false, reason: "CANNOT_CALL_SELF" };
      }

      const execution = await deps.idempotency.execute<CallMutationResult>({
        scope: "call.invite",
        actorId: uid,
        key: params.idempotencyKey,
        payload: { calleeId: params.calleeId },
        async run(): Promise<CallMutationResult> {
          const callee = await deps.users.findById(params.calleeId);

          if (callee === null || callee.isSuspended) {
            return { ok: false, reason: "USER_NOT_FOUND" };
          }

          const now = deps.clock();
          const nowMs = now.getTime();
          const nowIso = now.toISOString();

          const [rawCallerActive, rawCalleeActive] = await Promise.all([
            deps.calls.findActiveByUserId(uid),
            deps.calls.findActiveByUserId(params.calleeId),
          ]);

          const callerActiveCall =
            rawCallerActive === null ? null : await expireIfTimedOut(rawCallerActive, nowMs);

          const calleeActiveCall =
            rawCalleeActive === null ? null : await expireIfTimedOut(rawCalleeActive, nowMs);

          const [blocked, friend] = await Promise.all([
            deps.blocks.isBlocked(uid, params.calleeId),
            isActiveFriendship(uid, params.calleeId),
          ]);

          const evaluation = evaluateCallInvite({
            callerId: uid,
            calleeId: params.calleeId,
            isBlocked: blocked,
            isFriend: friend,
            callerActiveCall,
            calleeActiveCall,
          });

          if (!evaluation.ok) {
            return { ok: false, reason: evaluation.reason };
          }

          const draftCall: DirectCallRecord = {
            id: deps.idGenerator(),
            callerId: uid,
            calleeId: params.calleeId,
            state: "ringing",
            createdAt: nowIso,
            ringExpiresAt: computeCallRingExpiry(now, ringTimeoutSeconds),
            acceptedAt: null,
            endedAt: null,
            endedBy: null,
            endReason: null,
          };

          const created = await deps.calls.create(draftCall);

          if (!created.ok) {
            if (created.reason === "CALLER_BUSY") {
              return { ok: false, reason: "CALLER_BUSY" };
            }

            if (created.reason === "CALLEE_BUSY") {
              return { ok: false, reason: "CALLEE_BUSY" };
            }

            return { ok: false, reason: "CALL_ALREADY_EXISTS" };
          }

          await emitCallEvent("call.invited", created.call, nowIso);

          return { ok: true, call: created.call };
        },
      });

      if (!execution.ok) {
        return { ok: false, reason: execution.reason };
      }

      return execution.value;
    },

    async acceptCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.calls.findById(callId);

      if (existing === null) {
        return { ok: false, reason: "CALL_NOT_FOUND" };
      }

      const now = deps.clock();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();

      const checked = await expireIfTimedOut(existing, nowMs);

      const [blocked, friend] = await Promise.all([
        deps.blocks.isBlocked(checked.callerId, checked.calleeId),
        isActiveFriendship(checked.callerId, checked.calleeId),
      ]);

      const evaluation = evaluateCallAccept({
        call: existing,
        actorId: uid,
        nowMs,
        isBlocked: blocked,
        isFriend: friend,
      });

      if (!evaluation.ok) {
        if (evaluation.reason === "PAIR_BLOCKED" || evaluation.reason === "FRIENDSHIP_INACTIVE") {
          const terminated = await deps.calls.transitionState({
            callId: checked.id,
            expectedStates: ["ringing"],
            nextState: "ended",
            endedAt: nowIso,
            endedBy: uid,
            endReason: evaluation.reason === "PAIR_BLOCKED" ? "blocked" : "unfriended",
          });

          if (terminated.ok) {
            await emitCallEvent("call.ended", terminated.call, nowIso);
          }
        }

        return { ok: false, reason: evaluation.reason };
      }

      const accepted = await deps.calls.transitionState({
        callId: checked.id,
        expectedStates: ["ringing"],
        nextState: "accepted",
        acceptedAt: nowIso,
      });

      if (!accepted.ok) {
        return { ok: false, reason: "CALL_NOT_RINGING" };
      }

      await emitCallEvent("call.accepted", accepted.call, nowIso);

      return { ok: true, call: accepted.call };
    },

    async declineCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.calls.findById(callId);

      if (existing === null) {
        return { ok: false, reason: "CALL_NOT_FOUND" };
      }

      const now = deps.clock();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();

      const checked = await expireIfTimedOut(existing, nowMs);
      const blocked = await deps.blocks.isBlocked(checked.callerId, checked.calleeId);

      const evaluation = evaluateCallDecline({
        call: existing,
        actorId: uid,
        nowMs,
        isBlocked: blocked,
      });

      if (!evaluation.ok) {
        if (evaluation.reason === "PAIR_BLOCKED") {
          const terminated = await deps.calls.transitionState({
            callId: checked.id,
            expectedStates: ["ringing"],
            nextState: "ended",
            endedAt: nowIso,
            endedBy: uid,
            endReason: "blocked",
          });

          if (terminated.ok) {
            await emitCallEvent("call.ended", terminated.call, nowIso);
          }
        }

        return { ok: false, reason: evaluation.reason };
      }

      const declined = await deps.calls.transitionState({
        callId: checked.id,
        expectedStates: ["ringing"],
        nextState: "declined",
        endedAt: nowIso,
        endedBy: uid,
        endReason: "declined",
      });

      if (!declined.ok) {
        return { ok: false, reason: "CALL_NOT_RINGING" };
      }

      await emitCallEvent("call.declined", declined.call, nowIso);

      return { ok: true, call: declined.call };
    },

    async endCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.calls.findById(callId);

      if (existing === null) {
        return { ok: false, reason: "CALL_NOT_FOUND" };
      }

      const now = deps.clock();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();

      const checked = await expireIfTimedOut(existing, nowMs);
      const blocked = await deps.blocks.isBlocked(checked.callerId, checked.calleeId);

      const evaluation = evaluateCallEnd({
        call: existing,
        actorId: uid,
        nowMs,
        isBlocked: blocked,
      });

      if (!evaluation.ok) {
        return { ok: false, reason: evaluation.reason };
      }

      const ended = await deps.calls.transitionState({
        callId: checked.id,
        expectedStates: ["ringing", "accepted"],
        nextState: "ended",
        endedAt: nowIso,
        endedBy: uid,
        endReason: evaluation.endReason,
      });

      if (!ended.ok) {
        return { ok: false, reason: "CALL_ALREADY_ENDED" };
      }

      await emitCallEvent("call.ended", ended.call, nowIso);

      return { ok: true, call: ended.call };
    },

    async endActiveBetweenUsers(
      userA: string,
      userB: string,
      endedBy: string,
      reason: Extract<CallEndReason, "blocked" | "unfriended">,
    ): Promise<CallRecord | null> {
      const nowIso = deps.clock().toISOString();

      const ended = await deps.calls.endActiveBetweenUsers(userA, userB, endedBy, reason, nowIso);

      if (ended !== null) {
        await emitCallEvent("call.ended", ended, nowIso);
      }

      return ended;
    },

    sweepExpiredCalls: runExpiredCallSweep,

    startSweepTimer(
      intervalMs = Math.max(1_000, Math.floor((ringTimeoutSeconds * 1_000) / 2)),
    ): void {
      if (sweepTimer !== null) {
        return;
      }

      sweepTimer = setInterval(() => {
        runExpiredCallSweep().catch((error) => {
          logger.error("call.sweep.failed", {
            code: "CALL_SWEEP_FAILED",
            error,
          });
        });
      }, intervalMs);

      sweepTimer.unref();
    },

    stopSweepTimer(): void {
      if (sweepTimer !== null) {
        clearInterval(sweepTimer);
        sweepTimer = null;
      }
    },
  };
}
