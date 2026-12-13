import { describe, expect, it } from "vitest";
import type { DirectCallRecord } from "../../src/types/domain.js";
import {
  decodeCall,
  encodeCall,
  validateCallId,
} from "../../src/repositories/firebase/call-documents.js";

const call: DirectCallRecord = {
  id: "c1",
  callerId: "u1",
  calleeId: "u2",
  state: "ringing",
  createdAt: "2026-12-12T10:00:00.000Z",
  ringExpiresAt: "2026-12-12T10:00:30.000Z",
  acceptedAt: null,
  endedAt: null,
  endedBy: null,
  endReason: null,
};

describe("Firestore call documents", () => {
  it("stores snake_case fields and derives identity only from the document key", () => {
    const stored = encodeCall(call);
    expect(stored).toMatchObject({
      caller_id: "u1",
      callee_id: "u2",
      ring_deadline_at: call.ringExpiresAt,
    });
    expect(
      decodeCall({
        id: "c1",
        exists: true,
        data: () => ({ ...stored, id: "forged", token: "hidden" }),
      }),
    ).toEqual(call);
  });
  it("preserves malformed expiry but indexes it as already expired per the shared contract", () => {
    const broken = { ...call, ringExpiresAt: "not-a-timestamp" };
    const stored = encodeCall(broken);
    expect(stored.ring_deadline_at).toBe("0001-01-01T00:00:00.000Z");
    expect(decodeCall({ id: "c1", exists: true, data: () => stored })).toEqual(broken);
  });
  it("rejects forged derived deadlines, corrupt records, and invalid keys safely", () => {
    expect(decodeCall({ id: "c1", exists: false, data: () => undefined })).toBeNull();
    expect(() =>
      decodeCall({
        id: "c1",
        exists: true,
        data: () => ({ ...encodeCall(call), ring_deadline_at: "2027-01-01T00:00:00.000Z" }),
      }),
    ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA" }));
    expect(() =>
      decodeCall({ id: "bad/path", exists: true, data: () => encodeCall(call) }),
    ).toThrow(expect.objectContaining({ code: "INVALID_STORED_DATA" }));
    expect(() =>
      decodeCall({ id: "c1", exists: true, data: () => ({ secret: "private-provider-detail" }) }),
    ).not.toThrow("private-provider-detail");
  });
  it.each(["", "..", "bad/path", "__reserved__", "x".repeat(129), "bad\nkey"])(
    "rejects unsafe keys %s",
    (id) => {
      expect(() => validateCallId(id)).toThrow(
        expect.objectContaining({ code: "INVALID_CALL_ID" }),
      );
    },
  );
  it("rejects self calls, invalid dates, and unrelated end actors", () => {
    for (const record of [
      { ...call, calleeId: "u1" },
      { ...call, createdAt: "bad" },
      { ...call, endedBy: "outsider" },
    ]) {
      expect(() => encodeCall(record)).toThrow(
        expect.objectContaining({ code: "INVALID_CALL_DATA" }),
      );
    }
  });
});
