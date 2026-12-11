import { describe, expect, it } from "vitest";
import {
  DEFAULT_DECISION_WINDOW_SECONDS,
  type ConnectDecisionRecord,
} from "../../src/domain/decision.js";
import type { SparkSession } from "../../src/domain/matching.js";
import {
  decodeActiveSparkPointer,
  decodeDecision,
  decodeSparkSession,
  encodeDecision,
  encodeSparkSession,
  makeDecisionDocumentId,
  validateDecisionWindowSeconds,
  validateSparkId,
} from "../../src/repositories/firebase/spark-documents.js";

const createdAt = "2026-06-01T00:00:00.000Z";
const endedAt = "2026-06-01T00:05:00.000Z";
const deadlineAt = "2026-06-01T00:20:00.000Z";

const activeSession: SparkSession = {
  id: "spark-1",
  userA: "alice",
  userB: "bob",
  dateMode: true,
  state: "matched",
  createdAt,
  endedAt: null,
  endedBy: null,
  endReason: null,
};

const endedSession: SparkSession = {
  ...activeSession,
  state: "ended",
  endedAt,
  endedBy: "alice",
  endReason: "completed",
};

const decisionRecord: ConnectDecisionRecord = {
  sparkId: "spark-1",
  userId: "alice",
  decision: "accept",
  decidedAt: "2026-06-01T00:06:00.000Z",
};

describe("Firestore Spark and decision document boundary", () => {
  it("encodes active and ended Spark sessions with snake_case and decision_deadline_at", () => {
    const encodedActive = encodeSparkSession(activeSession, DEFAULT_DECISION_WINDOW_SECONDS);

    expect(encodedActive).toEqual({
      user_a: "alice",
      user_b: "bob",
      date_mode: true,
      state: "matched",
      created_at: createdAt,
      ended_at: null,
      ended_by: null,
      end_reason: null,
      decision_deadline_at: null,
    });

    const encodedEnded = encodeSparkSession(endedSession, DEFAULT_DECISION_WINDOW_SECONDS);

    expect(encodedEnded).toEqual({
      user_a: "alice",
      user_b: "bob",
      date_mode: true,
      state: "ended",
      created_at: createdAt,
      ended_at: endedAt,
      ended_by: "alice",
      end_reason: "completed",
      decision_deadline_at: deadlineAt,
    });
  });

  it("derives Spark identity from document id and strips forged fields", () => {
    const encoded = encodeSparkSession(endedSession, DEFAULT_DECISION_WINDOW_SECONDS);

    const decoded = decodeSparkSession({
      id: "spark-1",
      exists: true,
      data: () => ({
        ...encoded,
        id: "forged-spark-id",
        birth_date: "2000-01-01",
        compatibility_score: 99,
      }),
    });

    expect(decoded).toEqual(endedSession);
    expect(decoded).not.toHaveProperty("decision_deadline_at");
    expect(decoded).not.toHaveProperty("birth_date");
  });

  it("encodes and decodes decisions per (spark, user) and rejects mismatched keys", () => {
    const docId = makeDecisionDocumentId("spark-1", "alice");
    const encoded = encodeDecision(decisionRecord);

    expect(encoded).toEqual({
      spark_id: "spark-1",
      user_id: "alice",
      decision: "accept",
      decided_at: "2026-06-01T00:06:00.000Z",
    });

    expect(
      decodeDecision({
        id: docId,
        exists: true,
        data: () => ({ ...encoded, partner_decision: "decline" }),
      }),
    ).toEqual(decisionRecord);

    expect(() =>
      decodeDecision({
        id: "forged-doc-id",
        exists: true,
        data: () => encoded,
      }),
    ).toThrow("Không thể đọc dữ liệu quyết định kết nối.");

    const underscoreDocId = makeDecisionDocumentId("__spark", "alice__");

    expect(underscoreDocId).toBe("dec:__spark:alice__");
    expect(underscoreDocId).not.toMatch(/^__.*__$/);
    expect(
      decodeDecision({
        id: underscoreDocId,
        exists: true,
        data: () => ({
          spark_id: "__spark",
          user_id: "alice__",
          decision: "accept",
          decided_at: "2026-06-01T00:06:00.000Z",
        }),
      }),
    ).toMatchObject({ sparkId: "__spark", userId: "alice__" });
  });

  it("returns null for absent documents and rejects corrupt stored records safely", () => {
    expect(decodeSparkSession({ id: "missing", exists: false, data: () => undefined })).toBeNull();
    expect(decodeDecision({ id: "missing", exists: false, data: () => undefined })).toBeNull();
    expect(
      decodeActiveSparkPointer({ id: "alice", exists: false, data: () => undefined }),
    ).toBeNull();

    expect(() =>
      decodeSparkSession({
        id: "spark-1",
        exists: true,
        data: () => ({
          ...encodeSparkSession(activeSession, DEFAULT_DECISION_WINDOW_SECONDS),
          state: "ended",
          ended_at: null,
        }),
      }),
    ).toThrow("Không thể đọc dữ liệu phiên kết nối.");

    expect(() =>
      decodeSparkSession({
        id: "spark-1",
        exists: true,
        data: () => ({
          ...encodeSparkSession(activeSession, DEFAULT_DECISION_WINDOW_SECONDS),
          state: "cancelled",
          decision_deadline_at: "2026-06-01T00:15:00.000Z",
        }),
      }),
    ).toThrow("Không thể đọc dữ liệu phiên kết nối.");

    expect(() =>
      decodeActiveSparkPointer({
        id: "alice",
        exists: true,
        data: () => ({ spark_id: "" }),
      }),
    ).toThrow("Không thể đọc dữ liệu phiên kết nối.");
  });

  it("rejects unsafe ids, invalid decision windows, and malformed write inputs", () => {
    for (const unsafeId of ["", ".", "..", "a/b", "__reserved__", "x".repeat(129)]) {
      expect(() => validateSparkId(unsafeId)).toThrow("Mã phiên kết nối không hợp lệ.");
    }

    for (const badWindow of [0, -5, 1.5, 86_401, Number.NaN]) {
      expect(() => validateDecisionWindowSeconds(badWindow)).toThrow(
        "Thời hạn quyết định kết nối không hợp lệ.",
      );
    }

    expect(() =>
      encodeSparkSession(
        { ...activeSession, userA: "same-user", userB: "same-user" },
        DEFAULT_DECISION_WINDOW_SECONDS,
      ),
    ).toThrow("Dữ liệu phiên kết nối không hợp lệ.");

    expect(() =>
      encodeSparkSession(
        { ...activeSession, state: "ended", endedAt: null },
        DEFAULT_DECISION_WINDOW_SECONDS,
      ),
    ).toThrow("Dữ liệu phiên kết nối không hợp lệ.");

    expect(() => encodeDecision({ ...decisionRecord, decidedAt: "not-iso" })).toThrow(
      "Dữ liệu quyết định kết nối không hợp lệ.",
    );
  });
});
