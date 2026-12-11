import type { AuthPrincipal } from "../domain/auth.js";
import {
  type DecisionChoice,
  type PublicDecisionReceipt,
  evaluateDecisionWindow,
  isMutualAcceptance,
  toPublicDecisionReceipt,
} from "../domain/decision.js";
import type { SparkSession } from "../domain/matching.js";
import { type DomainEvent, buildConversationId, toCanonicalUserPair } from "../domain/social.js";
import type { Clock } from "../lib/clock.js";
import type { IdempotencyStore } from "../lib/idempotency.js";
import type { ConversationRepository } from "../repositories/conversation-repository.js";
import type { DecisionRepository } from "../repositories/decision-repository.js";
import type { FriendshipRepository } from "../repositories/friendship-repository.js";
import type { SparkRepository } from "../repositories/spark-repository.js";

export type DecisionFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "SPARK_NOT_FOUND"
  | "SPARK_NOT_ENDED"
  | "DECISION_WINDOW_CLOSED"
  | "DECISION_ALREADY_SUBMITTED"
  | "IDEMPOTENCY_KEY_REUSED";

export type DecisionSubmissionOutcome =
  | { ok: true; receipt: PublicDecisionReceipt }
  | { ok: false; reason: DecisionFailureReason };

export type SparkDecisionDependencies = {
  sparks: SparkRepository;
  decisions: DecisionRepository;
  friendships: FriendshipRepository;
  conversations: ConversationRepository;
  idempotency: IdempotencyStore;
  clock: Clock;
  decisionWindowSeconds: number;
  onEvent?: ((event: DomainEvent) => Promise<void> | void) | undefined;
  resolveEligibleUser: (uid: string) => Promise<DecisionFailureReason | null>;
  isPairBlocked: (userA: string, userB: string) => Promise<boolean>;
};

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
