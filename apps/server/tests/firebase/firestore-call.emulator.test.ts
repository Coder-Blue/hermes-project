import { Firestore } from "firebase-admin/firestore";
import { beforeAll, beforeEach, afterAll, describe, it, expect } from "vitest";
import { createFirestoreCallRepository } from "../../src/repositories/firebase/call-repository.js";
import { defineCallRepositoryContractTests } from "../repositories/call-repository.contract.js";
import type { DirectCallRecord } from "../../src/types/domain.js";

let db: Firestore;
const at = "2026-12-12T10:00:00.000Z";

function call(id: string, callerId = "u1", calleeId = "u2"): DirectCallRecord {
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

beforeAll(() => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  db = new Firestore({
    projectId: "demo-hermes",
    databaseId: "f8-call-tests",
    host: "127.0.0.1:8080",
    ssl: false,
  });
});

beforeEach(async () => {
  expect(
    (
      await fetch(
        "http://127.0.0.1:8080/emulator/v1/projects/demo-hermes/databases/f8-call-tests/documents",
        { method: "DELETE" },
      )
    ).status,
  ).toBe(200);
});

afterAll(async () => {
  if (db !== undefined) {
    await db.terminate();
  }
});

defineCallRepositoryContractTests("Firestore", () => createFirestoreCallRepository(db));

describe("F8 call transaction races", () => {
  it("allows only one winner for crossed calls and clears both leases on termination", async () => {
    const repo = createFirestoreCallRepository(db);

    const results = await Promise.all([
      repo.create(call("a")),
      repo.create(call("b", "u2", "u1")),
      repo.create(call("c", "u1", "u3")),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const active = await repo.findActiveByUserId("u1");
    expect(active).not.toBeNull();

    if (active === null) {
      throw new Error("Expected winning call");
    }

    const ended = await repo.endActiveBetweenUsers(
      active.callerId,
      active.calleeId,
      active.callerId,
      "blocked",
      at,
    );

    expect(ended).toMatchObject({ state: "ended", endReason: "blocked" });
    expect(await repo.findActiveByUserId(active.callerId)).toBeNull();
    expect(await repo.findActiveByUserId(active.calleeId)).toBeNull();
    expect((await db.collection("active_call_users").get()).empty).toBe(true);
  });
  it("keeps the first duplicate and does not delete a newer call pointer", async () => {
    const repo = createFirestoreCallRepository(db);
    expect((await repo.create(call("a"))).ok).toBe(true);
    expect(await repo.create(call("a", "u3", "u4"))).toEqual({
      ok: false,
      reason: "ALREADY_EXISTS",
    });
    await repo.transitionState({
      callId: "a",
      expectedStates: ["ringing"],
      nextState: "ended",
      endedAt: at,
      endedBy: "u1",
      endReason: "cancelled",
    });
    expect((await repo.create(call("b"))).ok).toBe(true);
    await repo.transitionState({ callId: "a", expectedStates: ["ended"], nextState: "ended" });
    expect((await repo.findActiveByUserId("u1"))?.id).toBe("b");
    expect((await repo.findActiveByUserId("u2"))?.id).toBe("b");
  });
  it("reclaims dangling and terminal pointers without overwriting a live call", async () => {
    const repo = createFirestoreCallRepository(db);
    await db.doc("active_call_users/u1").set({ call_id: "absent" });
    await db.doc("active_call_users/u2").set({ call_id: "absent" });
    expect(await repo.findActiveByUserId("u1")).toBeNull();
    expect((await repo.create(call("a"))).ok).toBe(true);
    expect((await repo.findActiveByUserId("u1"))?.id).toBe("a");
  });
  it("rejects corrupt pointer transactions without partial call writes", async () => {
    await db.doc("active_call_users/u2").set({ call_id: "bad/path" });
    await expect(createFirestoreCallRepository(db).create(call("a"))).rejects.toMatchObject({
      code: "INVALID_STORED_DATA",
    });
    expect((await db.doc("calls/a").get()).exists).toBe(false);
    expect((await db.doc("active_call_users/u1").get()).exists).toBe(false);
  });
});
