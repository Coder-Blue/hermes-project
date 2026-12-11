import { describe, expect, it } from "vitest";
import { evaluateDecisionWindow, isMutualAcceptance } from "../../src/domain/decision.js";
import { createSparkSession, endSparkSession } from "../../src/domain/matching.js";

describe("decision domain rules", () => {
  const baseSession = createSparkSession({
    id: "spark-1",
    userA: "u1",
    userB: "u2",
    dateMode: false,
    createdAt: "2026-06-01T00:00:00.000Z",
  });

  const endedSession = endSparkSession(baseSession, "u1", "completed", "2026-06-01T00:05:00.000Z");

  it("enforces ended state and exact window boundary across cases", () => {
    const cases = [
      {
        name: "rejects before Spark has ended",
        session: baseSession,
        nowIso: "2026-06-01T00:04:00.000Z",
        windowSeconds: 900,
        expected: { ok: false, reason: "SPARK_NOT_ENDED" },
      },
      {
        name: "accepts immediately after Spark ends",
        session: endedSession,
        nowIso: "2026-06-01T00:05:00.000Z",
        windowSeconds: 900,
        expected: { ok: true, deadlineIso: "2026-06-01T00:20:00.000Z" },
      },
      {
        name: "accepts on the exact deadline millisecond",
        session: endedSession,
        nowIso: "2026-06-01T00:20:00.000Z",
        windowSeconds: 900,
        expected: { ok: true, deadlineIso: "2026-06-01T00:20:00.000Z" },
      },
      {
        name: "rejects one millisecond after the deadline",
        session: endedSession,
        nowIso: "2026-06-01T00:20:00.001Z",
        windowSeconds: 900,
        expected: { ok: false, reason: "DECISION_WINDOW_CLOSED" },
      },
    ] as const;

    for (const tc of cases) {
      expect(
        evaluateDecisionWindow(tc.session, new Date(tc.nowIso), tc.windowSeconds),
        tc.name,
      ).toEqual(tc.expected);
    }
  });

  it("evaluates mutual acceptance only when both users accept", () => {
    expect(
      isMutualAcceptance(endedSession, [
        {
          sparkId: "spark-1",
          userId: "u1",
          decision: "accept",
          decidedAt: "2026-06-01T00:06:00.000Z",
        },
      ]),
    ).toBe(false);

    expect(
      isMutualAcceptance(endedSession, [
        {
          sparkId: "spark-1",
          userId: "u1",
          decision: "accept",
          decidedAt: "2026-06-01T00:06:00.000Z",
        },
        {
          sparkId: "spark-1",
          userId: "u2",
          decision: "decline",
          decidedAt: "2026-06-01T00:06:01.000Z",
        },
      ]),
    ).toBe(false);

    expect(
      isMutualAcceptance(endedSession, [
        {
          sparkId: "spark-1",
          userId: "u1",
          decision: "accept",
          decidedAt: "2026-06-01T00:06:00.000Z",
        },
        {
          sparkId: "spark-1",
          userId: "u2",
          decision: "accept",
          decidedAt: "2026-06-01T00:06:01.000Z",
        },
      ]),
    ).toBe(true);
  });
});
