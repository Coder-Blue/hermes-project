import type { AuthPrincipal } from "../domain/auth.js";
import {
  type DecisionChoice,
  evaluateDecisionWindow,
  isMutualAcceptance,
  toPublicDecisionReceipt,
} from "../domain/decision.js";
import type { SparkSession } from "../domain/matching.js";
import { buildConversationId, toCanonicalUserPair } from "../domain/social.js";
import type {
  DecisionFailureReason,
  DecisionSubmissionOutcome,
  SparkDecisionDependencies,
} from "../types/services.js";

export type { DecisionFailureReason, DecisionSubmissionOutcome, SparkDecisionDependencies };

export function createSparkDecisionHandler(deps: SparkDecisionDependencies) {
  async function finalizeMutualFriendshipIfReady(
    session: SparkSession,
    nowIso: string,
  ): Promise<void> {
    if (session.endReason === "blocked") {
      return;
    }

    if (await deps.isPairBlocked(session.userA, session.userB)) {
      return;
    }

    const allDecisions = await deps.decisions.listBySparkId(session.id);

    if (!isMutualAcceptance(session, allDecisions)) {
      return;
    }

    const pair = toCanonicalUserPair(session.userA, session.userB);

    const friendshipResult = await deps.friendships.createIfAbsent({
      id: pair.pairId,
      userLow: pair.userLow,
      userHigh: pair.userHigh,
      createdAt: nowIso,
      removedAt: null,
    });

    const conversationId = buildConversationId(pair.pairId);

    await deps.conversations.createIfAbsent({
      id: conversationId,
      friendshipId: pair.pairId,
      userLow: pair.userLow,
      userHigh: pair.userHigh,
      createdAt: nowIso,
      lastMessageAt: null,
    });

    if (friendshipResult.created && deps.onEvent !== undefined) {
      await deps.onEvent({
        type: "friendship.created",
        friendshipId: pair.pairId,
        conversationId,
        userIds: [pair.userLow, pair.userHigh],
        occurredAt: nowIso,
      });
    }
  }

  return async function submitDecision(
    principal: AuthPrincipal,
    params: { sessionId: string; decision: DecisionChoice; idempotencyKey: string },
  ): Promise<DecisionSubmissionOutcome> {
    const uid = principal.uid;
    const failure = await deps.resolveEligibleUser(uid);

    if (failure !== null) {
      return { ok: false, reason: failure };
    }

    const execution = await deps.idempotency.execute<DecisionSubmissionOutcome>({
      scope: "spark.decision",
      actorId: uid,
      key: params.idempotencyKey,
      payload: { sessionId: params.sessionId, decision: params.decision },
      async run(): Promise<DecisionSubmissionOutcome> {
        const session = await deps.sparks.findById(params.sessionId);

        if (session === null || (session.userA !== uid && session.userB !== uid)) {
          return { ok: false, reason: "SPARK_NOT_FOUND" };
        }

        const now = deps.clock();
        const windowCheck = evaluateDecisionWindow(session, now, deps.decisionWindowSeconds);

        if (!windowCheck.ok) {
          return { ok: false, reason: windowCheck.reason };
        }

        const nowIso = now.toISOString();

        const saved = await deps.decisions.saveOnce({
          sparkId: session.id,
          userId: uid,
          decision: params.decision,
          decidedAt: nowIso,
        });

        if (!saved.ok) {
          return { ok: false, reason: "DECISION_ALREADY_SUBMITTED" };
        }

        if (params.decision === "accept") {
          await finalizeMutualFriendshipIfReady(session, nowIso);
        }

        return {
          ok: true,
          receipt: toPublicDecisionReceipt(saved.record),
        };
      },
    });

    if (!execution.ok) {
      return { ok: false, reason: execution.reason };
    }

    return execution.value;
  };
}
