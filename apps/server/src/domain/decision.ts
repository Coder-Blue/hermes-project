import type { SparkSession } from "./matching.js";

export const DEFAULT_DECISION_WINDOW_SECONDS = 900;

export type DecisionChoice = "accept" | "decline";

export type ConnectDecisionRecord = {
  sparkId: string;
  userId: string;
  decision: DecisionChoice;
  decidedAt: string;
};

export type PublicDecisionReceipt = {
  sparkId: string;
  decision: DecisionChoice;
  decidedAt: string;
};

export type DecisionEligibilityResult =
  | { ok: true; deadlineIso: string }
  | { ok: false; reason: "SPARK_NOT_ENDED" | "DECISION_WINDOW_CLOSED" };

export function toPublicDecisionReceipt(record: ConnectDecisionRecord): PublicDecisionReceipt {
  return {
    sparkId: record.sparkId,
    decision: record.decision,
    decidedAt: record.decidedAt,
  };
}

export function evaluateDecisionWindow(
  session: SparkSession,
  now: Date,
  decisionWindowSeconds: number,
): DecisionEligibilityResult {
  if (session.state !== "ended" || session.endedAt === null) {
    return { ok: false, reason: "SPARK_NOT_ENDED" };
  }

  const endedAtMs = Date.parse(session.endedAt);

  if (Number.isNaN(endedAtMs)) {
    return { ok: false, reason: "DECISION_WINDOW_CLOSED" };
  }

  const deadlineMs = endedAtMs + decisionWindowSeconds * 1000;

  if (now.getTime() > deadlineMs) {
    return { ok: false, reason: "DECISION_WINDOW_CLOSED" };
  }

  return {
    ok: true,
    deadlineIso: new Date(deadlineMs).toISOString(),
  };
}

export function isMutualAcceptance(
  session: SparkSession,
  decisions: readonly ConnectDecisionRecord[],
): boolean {
  const decisionA = decisions.find((item) => item.userId === session.userA);
  const decisionB = decisions.find((item) => item.userId === session.userB);

  return decisionA?.decision === "accept" && decisionB?.decision === "accept";
}
