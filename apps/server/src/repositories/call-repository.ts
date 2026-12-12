import { isActiveCall, isActiveCallState } from "../domain/call.js";
import type { CallEndReason, DirectCallRecord } from "../types/domain.js";
import type {
  CallRepository,
  CreateCallRepoResult,
  TransitionCallRepoParams,
  TransitionCallRepoResult,
} from "../types/repositories.js";

export type {
  CallRepository,
  CreateCallRepoResult,
  TransitionCallRepoParams,
  TransitionCallRepoResult,
};

function cloneCall(call: DirectCallRecord): DirectCallRecord {
  return { ...call };
}

export function createInMemoryCallRepository(
  initialCalls: readonly DirectCallRecord[] = [],
): CallRepository {
  const store = new Map<string, DirectCallRecord>();

  for (const call of initialCalls) {
    store.set(call.id, cloneCall(call));
  }

  function findActiveForUser(userId: string): DirectCallRecord | null {
    for (const call of store.values()) {
      if (!isActiveCall(call)) {
        continue;
      }

      if (call.callerId === userId || call.calleeId === userId) {
        return call;
      }
    }

    return null;
  }

  return {
    async findById(callId: string): Promise<DirectCallRecord | null> {
      const call = store.get(callId);

      return call === undefined ? null : cloneCall(call);
    },

    async findActiveByUserId(userId: string): Promise<DirectCallRecord | null> {
      const active = findActiveForUser(userId);

      return active === null ? null : cloneCall(active);
    },

    async listRingingExpiredBefore(nowIso: string): Promise<DirectCallRecord[]> {
      const nowMs = Date.parse(nowIso);
      const expired: DirectCallRecord[] = [];

      for (const call of store.values()) {
        if (call.state !== "ringing") {
          continue;
        }

        const ringExpiresAtMs = Date.parse(call.ringExpiresAt);

        if (!Number.isNaN(ringExpiresAtMs) && ringExpiresAtMs <= nowMs) {
          expired.push(cloneCall(call));
        }
      }

      return expired.toSorted(
        (a, b) => a.ringExpiresAt.localeCompare(b.ringExpiresAt) || a.id.localeCompare(b.id),
      );
    },

    async create(call: DirectCallRecord): Promise<CreateCallRepoResult> {
      if (store.has(call.id)) {
        return { ok: false, reason: "ALREADY_EXISTS" };
      }

      if (findActiveForUser(call.callerId) !== null) {
        return { ok: false, reason: "CALLER_BUSY" };
      }

      if (findActiveForUser(call.calleeId) !== null) {
        return { ok: false, reason: "CALLEE_BUSY" };
      }

      const stored = cloneCall(call);
      store.set(stored.id, stored);

      return { ok: true, call: cloneCall(stored) };
    },

    async transitionState(params: TransitionCallRepoParams): Promise<TransitionCallRepoResult> {
      const existing = store.get(params.callId);

      if (existing === undefined) {
        return { ok: false, reason: "CALL_NOT_FOUND" };
      }

      if (!params.expectedStates.includes(existing.state)) {
        return { ok: false, reason: "INVALID_STATE" };
      }

      const updated: DirectCallRecord = {
        ...existing,
        state: params.nextState,
        acceptedAt: params.acceptedAt !== undefined ? params.acceptedAt : existing.acceptedAt,
        endedAt: params.endedAt !== undefined ? params.endedAt : existing.endedAt,
        endedBy: params.endedBy !== undefined ? params.endedBy : existing.endedBy,
        endReason: params.endReason !== undefined ? params.endReason : existing.endReason,
      };

      store.set(updated.id, updated);

      return { ok: true, call: cloneCall(updated) };
    },

    async endActiveBetweenUsers(
      userA: string,
      userB: string,
      endedBy: string,
      endReason: Extract<CallEndReason, "blocked" | "unfriended">,
      endedAt: string,
    ): Promise<DirectCallRecord | null> {
      for (const call of store.values()) {
        if (!isActiveCallState(call.state)) {
          continue;
        }

        const isPair =
          (call.callerId === userA && call.calleeId === userB) ||
          (call.callerId === userB && call.calleeId === userA);

        if (!isPair) {
          continue;
        }

        const ended: DirectCallRecord = {
          ...call,
          state: "ended",
          endedAt,
          endedBy,
          endReason,
        };

        store.set(ended.id, ended);

        return cloneCall(ended);
      }

      return null;
    },
  };
}
