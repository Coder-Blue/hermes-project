import type { AuthPrincipal } from "../domain/auth.js";
import {
  type LeaveCooldownState,
  type QueueEntry,
  createInitialCooldownState,
  createSparkSession,
  endSparkSession,
  isCooldownActive,
  recordQueueLeave,
  selectCompatibleCandidates,
  toPublicSparkSession,
} from "../domain/matching.js";
import type { UserProfile } from "../domain/profile.js";
import { toCanonicalUserPair } from "../domain/social.js";
import type { UserRecord } from "../domain/user.js";
import { DEFAULT_DECISION_WINDOW_SECONDS } from "../lib/env.js";
import { createSparkDecisionHandler } from "./spark-decision.js";
import { resolveEligibleUser } from "./eligibility.js";
import type {
  BlockChecker,
  DomainEventPublisher,
  EndOrSkipSessionResult,
  JoinQueueOutcome,
  JoinQueueResult,
  LeaveQueueResult,
  SparkFailureReason,
  SparkService,
  SparkServiceDependencies,
  SparkStatusResult,
  SubmitDecisionResult,
} from "../types/services.js";

export type {
  BlockChecker,
  DomainEventPublisher,
  EndOrSkipSessionResult,
  JoinQueueOutcome,
  JoinQueueResult,
  LeaveQueueResult,
  SparkFailureReason,
  SparkService,
  SparkServiceDependencies,
  SparkStatusResult,
  SubmitDecisionResult,
};

const PRESENCE_LEASE_MS = 60_000;

export function createSparkService(deps: SparkServiceDependencies): SparkService {
  const decisionWindowSeconds = deps.decisionWindowSeconds ?? DEFAULT_DECISION_WINDOW_SECONDS;
  const cooldowns = new Map<string, LeaveCooldownState>();
  const skippedPairs = new Set<string>();

  async function isPairBlocked(userA: string, userB: string): Promise<boolean> {
    if (await deps.blocks.isBlocked(userA, userB)) {
      return true;
    }

    if (deps.isBlocked !== undefined) {
      return await deps.isBlocked(userA, userB);
    }

    return false;
  }

  async function claimPairAtomically(
    selfEntry: QueueEntry,
    candidate: QueueEntry,
  ): Promise<boolean> {
    const firstEntry = selfEntry.userId < candidate.userId ? selfEntry : candidate;
    const secondEntry = selfEntry.userId < candidate.userId ? candidate : selfEntry;

    const firstClaimed = await deps.queue.claim(firstEntry.userId);

    if (!firstClaimed) {
      return false;
    }

    const secondClaimed = await deps.queue.claim(secondEntry.userId);

    if (!secondClaimed) {
      await deps.queue.enqueue(firstEntry);

      return false;
    }

    return true;
  }

  async function transitionSessionToEnded(
    principal: AuthPrincipal,
    sessionId: string,
    endReason: "completed" | "skipped",
  ): Promise<EndOrSkipSessionResult> {
    const uid = principal.uid;
    const failure = await resolveEligibleUser(deps.users, uid);

    if (failure !== null) {
      return { ok: false, reason: failure };
    }

    const session = await deps.sparks.findById(sessionId);

    if (session === null || (session.userA !== uid && session.userB !== uid)) {
      return { ok: false, reason: "SPARK_NOT_FOUND" };
    }

    if (session.state === "ended" || session.state === "cancelled") {
      return { ok: true, session: toPublicSparkSession(session) };
    }

    const ended = endSparkSession(session, uid, endReason, deps.clock().toISOString());
    await deps.sparks.save(ended);

    if (ended.endedAt !== null && deps.onEvent !== undefined) {
      await deps.onEvent({
        type: "spark.ended",
        sparkId: ended.id,
        endedBy: uid,
        reason: endReason,
        recipientIds: [ended.userA, ended.userB],
        occurredAt: ended.endedAt,
      });
    }

    if (endReason === "skipped") {
      skippedPairs.add(toCanonicalUserPair(session.userA, session.userB).pairId);
    }

    return { ok: true, session: toPublicSparkSession(ended) };
  }

  const submitDecision = createSparkDecisionHandler({
    sparks: deps.sparks,
    decisions: deps.decisions,
    friendships: deps.friendships,
    conversations: deps.conversations,
    idempotency: deps.idempotency,
    clock: deps.clock,
    decisionWindowSeconds,
    onEvent: deps.onEvent,
    resolveEligibleUser: (uid) => resolveEligibleUser(deps.users, uid),
    isPairBlocked,
  });

  return {
    async joinQueue(
      principal: AuthPrincipal,
      input: { dateMode?: boolean | undefined },
    ): Promise<JoinQueueResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if ((await deps.sparks.findActiveByUserId(uid)) !== null) {
        return { ok: false, reason: "SPARK_ALREADY_ACTIVE" };
      }

      const now = deps.clock();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();

      const existingCooldown = cooldowns.get(uid) ?? createInitialCooldownState();

      if (isCooldownActive(existingCooldown, nowMs)) {
        return { ok: false, reason: "QUEUE_COOLDOWN_ACTIVE" };
      }

      const waitingAll = await deps.queue.listWaiting();

      if (waitingAll.some((entry) => entry.userId === uid)) {
        return { ok: false, reason: "ALREADY_IN_QUEUE" };
      }

      const dateMode = input.dateMode === true;

      if (dateMode) {
        const selfProfile = await deps.profiles.findByUserId(uid);

        if (selfProfile === null || !selfProfile.dateMode.enabled) {
          return { ok: false, reason: "DATE_MODE_DISABLED" };
        }
      }

      const selfEntry: QueueEntry = {
        userId: uid,
        joinedAt: nowIso,
        dateMode,
      };

      await deps.queue.setPresence({
        userId: uid,
        online: true,
        updatedAt: nowIso,
        expiresAt: new Date(nowMs + PRESENCE_LEASE_MS).toISOString(),
      });

      await deps.queue.enqueue(selfEntry);

      const waitingCandidates = await deps.queue.listWaiting({ dateMode });

      const candidateIds = waitingCandidates
        .map((entry) => entry.userId)
        .filter((candidateId) => candidateId !== uid);

      if (candidateIds.length === 0) {
        return { ok: true, outcome: { status: "queued", entry: selfEntry } };
      }

      const allBatchIds = [uid, ...candidateIds];

      const [loadedUsers, loadedProfiles] = await Promise.all([
        deps.users.findByIds(allBatchIds),
        dateMode ? deps.profiles.findByUserIds(allBatchIds) : Promise.resolve<UserProfile[]>([]),
      ]);

      const usersById = new Map<string, UserRecord>(loadedUsers.map((u) => [u.id, u]));
      const profilesById = new Map<string, UserProfile>(loadedProfiles.map((p) => [p.userId, p]));

      const excludedPartnerIds = new Set<string>();
      const activeUserIds = new Set<string>();

      for (const candidateId of candidateIds) {
        const pairKey = toCanonicalUserPair(uid, candidateId).pairId;

        if (skippedPairs.has(pairKey) || (await isPairBlocked(uid, candidateId))) {
          excludedPartnerIds.add(candidateId);
        }

        if ((await deps.sparks.findActiveByUserId(candidateId)) !== null) {
          activeUserIds.add(candidateId);
        }
      }

      const compatible = selectCompatibleCandidates({
        seekerId: uid,
        dateMode,
        waitingEntries: waitingCandidates,
        usersById,
        profilesById,
        activeUserIds,
        excludedPartnerIds,
        now,
      });

      for (const candidate of compatible) {
        const claimedBoth = await claimPairAtomically(selfEntry, candidate);

        if (!claimedBoth) {
          const concurrentSession = await deps.sparks.findActiveByUserId(uid);

          if (concurrentSession !== null) {
            return {
              ok: true,
              outcome: { status: "matched", session: toPublicSparkSession(concurrentSession) },
            };
          }

          continue;
        }

        const session = createSparkSession({
          id: deps.idGenerator(),
          userA: candidate.userId,
          userB: uid,
          dateMode,
          createdAt: nowIso,
        });

        const created = await deps.sparks.create(session);

        if (!created.ok) {
          const fallbackSession = await deps.sparks.findActiveByUserId(uid);

          if (fallbackSession !== null) {
            if ((await deps.sparks.findActiveByUserId(candidate.userId)) === null) {
              await deps.queue.enqueue(candidate);
            }

            return {
              ok: true,
              outcome: { status: "matched", session: toPublicSparkSession(fallbackSession) },
            };
          }

          // Both entries were claimed before the create failed; restore anyone still waiting.
          await deps.queue.enqueue(selfEntry);

          if ((await deps.sparks.findActiveByUserId(candidate.userId)) === null) {
            await deps.queue.enqueue(candidate);
          }

          continue;
        }

        cooldowns.delete(uid);
        cooldowns.delete(candidate.userId);

        return {
          ok: true,
          outcome: { status: "matched", session: toPublicSparkSession(session) },
        };
      }

      const concurrentSession = await deps.sparks.findActiveByUserId(uid);

      if (concurrentSession !== null) {
        return {
          ok: true,
          outcome: { status: "matched", session: toPublicSparkSession(concurrentSession) },
        };
      }

      return { ok: true, outcome: { status: "queued", entry: selfEntry } };
    },

    async leaveQueue(principal: AuthPrincipal): Promise<LeaveQueueResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const waiting = await deps.queue.listWaiting();
      const existingEntry = waiting.find((entry) => entry.userId === uid);
      const removed = await deps.queue.dequeue(uid);

      if (removed && existingEntry !== undefined) {
        const nowMs = deps.clock().getTime();
        const joinedAtMs = Date.parse(existingEntry.joinedAt);
        const currentCooldown = cooldowns.get(uid) ?? createInitialCooldownState();

        cooldowns.set(uid, recordQueueLeave(currentCooldown, joinedAtMs, nowMs));
      }

      return { ok: true, left: removed };
    },

    async getStatus(principal: AuthPrincipal): Promise<SparkStatusResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const active = await deps.sparks.findActiveByUserId(uid);
      const waiting = await deps.queue.listWaiting();
      const queueEntry = waiting.find((entry) => entry.userId === uid) ?? null;

      const nowMs = deps.clock().getTime();
      const cooldown = cooldowns.get(uid) ?? createInitialCooldownState();

      const cooldownUntil =
        isCooldownActive(cooldown, nowMs) && cooldown.cooldownUntilMs !== null
          ? new Date(cooldown.cooldownUntilMs).toISOString()
          : null;

      return {
        ok: true,
        activeSession: active === null ? null : toPublicSparkSession(active),
        queueEntry,
        cooldownUntil,
      };
    },

    async endSession(principal: AuthPrincipal, sessionId: string): Promise<EndOrSkipSessionResult> {
      return await transitionSessionToEnded(principal, sessionId, "completed");
    },

    async skipSession(
      principal: AuthPrincipal,
      sessionId: string,
    ): Promise<EndOrSkipSessionResult> {
      return await transitionSessionToEnded(principal, sessionId, "skipped");
    },

    submitDecision,
  };
}
