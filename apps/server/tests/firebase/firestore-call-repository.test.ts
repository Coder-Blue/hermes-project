import { describe, expect, it, vi } from "vitest";
import { createFirestoreCallRepository } from "../../src/repositories/firebase/call-repository.js";
import { encodeCall } from "../../src/repositories/firebase/call-documents.js";
import type { DirectCallRecord } from "../../src/types/domain.js";
import { defineCallRepositoryContractTests } from "../repositories/call-repository.contract.js";
import { createCallFirestoreFixture } from "./firestore-call-fixture.js";

const at = "2026-12-12T10:00:00.000Z";

function call(id = "c1", callerId = "u1", calleeId = "u2"): DirectCallRecord {
  return {
    id,
    callerId,
    calleeId,
    state: "ringing",
    createdAt: at,
    ringExpiresAt: "2026-12-12T10:00:30.000Z",
    acceptedAt: null,
    endedAt: null,
    endedBy: null,
    endReason: null,
  };
}

function fixture() {
  const f = createCallFirestoreFixture();

  return { ...f, repo: createFirestoreCallRepository(f.client) };
}

defineCallRepositoryContractTests("Firestore transactional fixture", () => fixture().repo);

describe("Firestore call boundaries and pointer integrity", () => {
  it("reads both block directions transactionally before inviting or accepting", async () => {
    for (const path of ["blocks/blk:u1:u2", "blocks/blk:u2:u1"]) {
      const f = fixture();
      const reversed = path.endsWith("u2:u1");
      f.docs.set(path, {
        blocker_id: reversed ? "u2" : "u1",
        blocked_id: reversed ? "u1" : "u2",
        created_at: at,
      });
      await expect(f.repo.create(call())).rejects.toMatchObject({
        status: 403,
        code: "PAIR_BLOCKED",
      });
      expect(f.docs.has("calls/c1")).toBe(false);
      f.docs.delete(path);
      await f.repo.create(call());
      f.docs.set(path, {
        blocker_id: reversed ? "u2" : "u1",
        blocked_id: reversed ? "u1" : "u2",
        created_at: at,
      });
      await expect(
        f.repo.transitionState({
          callId: "c1",
          expectedStates: ["ringing"],
          nextState: "accepted",
          acceptedAt: at,
        }),
      ).rejects.toMatchObject({ code: "PAIR_BLOCKED" });
      expect((await f.repo.findById("c1"))?.state).toBe("ringing");
    }
  });
  it.each(["", "..", "bad/path", "__reserved__", "x".repeat(129), "bad\nkey"])(
    "validates unsafe ids before I/O: %s",
    async (id) => {
      const f = fixture();
      const read = vi.spyOn(f.client, "getAll");
      const transaction = vi.spyOn(f.client, "runTransaction");
      await expect(f.repo.findById(id)).rejects.toMatchObject({ code: "INVALID_CALL_ID" });
      await expect(f.repo.create(call(id))).rejects.toMatchObject({ code: "INVALID_CALL_ID" });
      await expect(
        f.repo.transitionState({ callId: id, expectedStates: ["ringing"], nextState: "ended" }),
      ).rejects.toMatchObject({ code: "INVALID_CALL_TRANSITION" });
      await expect(f.repo.findActiveByUserId(id)).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      expect(read).not.toHaveBeenCalled();
      expect(transaction).not.toHaveBeenCalled();
    },
  );
  it("returns missing state, refuses unmatched transitions and malformed parameters", async () => {
    const f = fixture();
    expect(await f.repo.findById("missing")).toBeNull();
    expect(await f.repo.findActiveByUserId("u1")).toBeNull();
    expect(
      await f.repo.transitionState({
        callId: "missing",
        expectedStates: ["ringing"],
        nextState: "ended",
      }),
    ).toEqual({ ok: false, reason: "CALL_NOT_FOUND" });
    await expect(f.repo.listRingingExpiredBefore("bad")).rejects.toMatchObject({
      code: "INVALID_CALL_TIME",
    });
    await expect(
      f.repo.endActiveBetweenUsers("u1", "u1", "u1", "blocked", at),
    ).rejects.toMatchObject({ code: "INVALID_CALL_DATA" });
    await expect(
      f.repo.endActiveBetweenUsers("u1", "u2", "outsider", "blocked", at),
    ).rejects.toMatchObject({ code: "INVALID_CALL_DATA" });
    expect(await f.repo.endActiveBetweenUsers("u1", "u2", "u1", "blocked", at)).toBeNull();
  });
  it("keeps duplicate calls unchanged and creates terminal records without active pointers", async () => {
    const f = fixture();

    const terminal = {
      ...call(),
      state: "ended" as const,
      endedAt: at,
      endedBy: "u1",
      endReason: "completed" as const,
    };

    expect((await f.repo.create(terminal)).ok).toBe(true);
    expect(f.docs.size).toBe(1);
    expect(await f.repo.create(call())).toEqual({ ok: false, reason: "ALREADY_EXISTS" });
    expect(await f.repo.findById("c1")).toEqual(terminal);
  });
  it("reclaims dangling or terminal pointers and ignores pointers to unrelated participants", async () => {
    const f = fixture();
    f.docs.set("active_call_users/u1", { call_id: "missing" });
    expect(await f.repo.findActiveByUserId("u1")).toBeNull();
    expect((await f.repo.create(call())).ok).toBe(true);
    f.docs.set("active_call_users/outsider", { call_id: "c1" });
    expect(await f.repo.findActiveByUserId("outsider")).toBeNull();
    await f.repo.transitionState({
      callId: "c1",
      expectedStates: ["ringing"],
      nextState: "declined",
      endedAt: at,
      endedBy: "u2",
      endReason: "declined",
    });
    f.docs.set("active_call_users/u1", { call_id: "c1" });
    expect(await f.repo.findActiveByUserId("u1")).toBeNull();
    expect((await f.repo.create(call("c2"))).ok).toBe(true);
  });
  it("preserves newer active pointers and refuses reactivation while either participant is busy", async () => {
    const f = fixture();
    await f.repo.create(call("c1"));
    await f.repo.transitionState({
      callId: "c1",
      expectedStates: ["ringing"],
      nextState: "ended",
      endedAt: at,
      endedBy: "u1",
      endReason: "cancelled",
    });
    await f.repo.create(call("c2"));
    expect(
      await f.repo.transitionState({
        callId: "c1",
        expectedStates: ["ended"],
        nextState: "accepted",
      }),
    ).toEqual({ ok: false, reason: "INVALID_STATE" });
    await f.repo.transitionState({
      callId: "c1",
      expectedStates: ["ended"],
      nextState: "ended",
      endedBy: null,
      endReason: null,
    });
    expect((await f.repo.findActiveByUserId("u1"))?.id).toBe("c2");
    expect((await f.repo.findActiveByUserId("u2"))?.id).toBe("c2");
    expect(await f.repo.endActiveBetweenUsers("u1", "u3", "u1", "unfriended", at)).toBeNull();
  });
  it("rolls back all writes and sanitizes provider errors", async () => {
    const f = fixture();
    f.failNextCommit();
    await expect(f.repo.create(call())).rejects.toMatchObject({
      code: "PERSISTENCE_UNAVAILABLE",
      status: 503,
    });
    expect(f.docs.size).toBe(0);
    vi.spyOn(f.client, "getAll").mockRejectedValue(new Error("private-provider-detail"));
    await expect(f.repo.findById("c1")).rejects.not.toThrow("private-provider-detail");
  });
  it("validates corrupt stored pointers and records without leaking their contents", async () => {
    const f = fixture();
    f.docs.set("active_call_users/u1", { call_id: "bad/path" });
    await expect(f.repo.create(call())).rejects.toMatchObject({ code: "INVALID_STORED_DATA" });
    f.docs.set("calls/c1", { ...encodeCall(call()), ring_deadline_at: "2027-01-01T00:00:00.000Z" });
    await expect(f.repo.findById("c1")).rejects.toMatchObject({ code: "INVALID_STORED_DATA" });
  });
});
