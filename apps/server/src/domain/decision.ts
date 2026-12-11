import type { SparkSession } from "./matching.js";
import type {
  ConnectDecisionRecord,
  DecisionChoice,
  DecisionEligibilityResult,
  PublicDecisionReceipt,
} from "../types/domain.js";

export type {
  ConnectDecisionRecord,
  DecisionChoice,
  DecisionEligibilityResult,
  PublicDecisionReceipt,
};

export const DEFAULT_DECISION_WINDOW_SECONDS = 900;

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
