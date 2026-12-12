import { describe, expect, it } from "vitest";
import type { CallRepository } from "../../src/repositories/call-repository.js";
import type { DirectCallRecord } from "../../src/types/domain.js";

function sampleCall(overrides: Partial<DirectCallRecord> = {}): DirectCallRecord {
  return {
    id: "call-contract-1",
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

export function defineCallRepositoryContractTests(
  label: string,
  createRepo: () => CallRepository | Promise<CallRepository>,
): void {
  describe(`${label} CallRepository contract`, () => {
    it("enforces single active call per participant and transitions states atomically", async () => {
      const repo = await createRepo();

      const first = await repo.create(sampleCall({ id: "c-1", callerId: "u-1", calleeId: "u-2" }));

      expect(first.ok).toBe(true);

      const callerBusy = await repo.create(
        sampleCall({ id: "c-2", callerId: "u-1", calleeId: "u-3" }),
      );

      expect(callerBusy).toEqual({ ok: false, reason: "CALLER_BUSY" });

      const calleeBusy = await repo.create(
        sampleCall({ id: "c-3", callerId: "u-3", calleeId: "u-2" }),
      );

      expect(calleeBusy).toEqual({ ok: false, reason: "CALLEE_BUSY" });

      expect((await repo.findActiveByUserId("u-1"))?.id).toBe("c-1");
      expect((await repo.findActiveByUserId("u-2"))?.id).toBe("c-1");

      const accepted = await repo.transitionState({
        callId: "c-1",
        expectedStates: ["ringing"],
        nextState: "accepted",
        acceptedAt: "2026-12-12T10:00:05.000Z",
      });

      expect(accepted.ok).toBe(true);

      const invalidReaccept = await repo.transitionState({
        callId: "c-1",
        expectedStates: ["ringing"],
        nextState: "accepted",
        acceptedAt: "2026-12-12T10:00:06.000Z",
      });

      expect(invalidReaccept).toEqual({ ok: false, reason: "INVALID_STATE" });

      const ended = await repo.transitionState({
        callId: "c-1",
        expectedStates: ["ringing", "accepted"],
        nextState: "ended",
        endedAt: "2026-12-12T10:02:00.000Z",
        endedBy: "u-1",
        endReason: "completed",
      });

      expect(ended.ok).toBe(true);
      expect(await repo.findActiveByUserId("u-1")).toBeNull();
    });

    it("lists expired ringing calls and terminates active calls between a pair", async () => {
      const repo = await createRepo();

      await repo.create(
        sampleCall({
          id: "c-exp-1",
          callerId: "u-1",
          calleeId: "u-2",
          ringExpiresAt: "2026-12-12T10:00:30.000Z",
        }),
      );

      await repo.create(
        sampleCall({
          id: "c-exp-2",
          callerId: "u-3",
          calleeId: "u-4",
          ringExpiresAt: "2026-12-12T10:01:00.000Z",
        }),
      );

      const expiredAt45 = await repo.listRingingExpiredBefore("2026-12-12T10:00:45.000Z");

      expect(expiredAt45.map((c) => c.id)).toEqual(["c-exp-1"]);

      const terminated = await repo.endActiveBetweenUsers(
        "u-4",
        "u-3",
        "u-4",
        "blocked",
        "2026-12-12T10:00:45.000Z",
      );

      expect(terminated).toMatchObject({
        id: "c-exp-2",
        state: "ended",
        endedBy: "u-4",
        endReason: "blocked",
      });
    });

    it("treats a ringing call with an unparseable expiry as expired", async () => {
      const repo = await createRepo();

      await repo.create(
        sampleCall({
          id: "c-corrupt",
          callerId: "u-5",
          calleeId: "u-6",
          ringExpiresAt: "not-a-timestamp",
        }),
      );

      const expired = await repo.listRingingExpiredBefore("2026-12-12T10:00:00.000Z");

      expect(expired.map((call) => call.id)).toEqual(["c-corrupt"]);
    });
  });
}
