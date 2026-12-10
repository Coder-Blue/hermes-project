export type ConnectChoice = "pending" | "accepted" | "declined" | "expired";

export interface SparkDecision {
  readonly sparkId: string;
  readonly userId: string;
  readonly decision: ConnectChoice;
  readonly decidedAt: string;
}

/**
 * Checks whether both participants privately chose `accepted`.
 */
export function hasMutualAcceptance(
  decisionA: SparkDecision | null,
  decisionB: SparkDecision | null,
): boolean {
  if (decisionA === null || decisionB === null) {
    return false;
  }

  return decisionA.decision === "accepted" && decisionB.decision === "accepted";
}
