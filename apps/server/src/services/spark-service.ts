import type { AuthPrincipal } from "../domain/auth.js";
import {
  type IdGenerator,
  type LeaveCooldownState,
  type PublicSparkSession,
  type QueueEntry,
  type SparkSession,
  createInitialCooldownState,
  createSparkSession,
  endSparkSession,
  isCooldownActive,
  recordQueueLeave,
  selectCompatibleCandidates,
  toPublicSparkSession,
} from "../domain/matching.js";
import type { UserProfile } from "../domain/profile.js";
import type { UserRecord } from "../domain/user.js";
import type { Clock } from "../lib/clock.js";
import type { ProfileRepository } from "../repositories/profile-repository.js";
import type { QueueRepository } from "../repositories/queue-repository.js";
import type { UserRepository } from "../repositories/user-repository.js";

const PRESENCE_LEASE_MS = 60_000;

export type SparkFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "SPARK_ALREADY_ACTIVE"
  | "ALREADY_IN_QUEUE"
  | "QUEUE_COOLDOWN_ACTIVE"
  | "DATE_MODE_DISABLED"
  | "SPARK_NOT_FOUND";

export type JoinQueueOutcome =
  | { status: "queued"; entry: QueueEntry }
  | { status: "matched"; session: PublicSparkSession };

export type JoinQueueResult =
  | { ok: true; outcome: JoinQueueOutcome }
  | { ok: false; reason: SparkFailureReason };

export type LeaveQueueResult =
  | { ok: true; left: boolean }
  | { ok: false; reason: SparkFailureReason };

export type SparkStatusResult =
  | {
      ok: true;
      activeSession: PublicSparkSession | null;
      queueEntry: QueueEntry | null;
      cooldownUntil: string | null;
    }
  | { ok: false; reason: SparkFailureReason };

export type SkipSessionResult =
  | { ok: true; session: PublicSparkSession }
  | { ok: false; reason: SparkFailureReason };

export type BlockChecker = (userA: string, userB: string) => Promise<boolean> | boolean;

export type SparkServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  queue: QueueRepository;
  clock: Clock;
  idGenerator: IdGenerator;
  isBlocked?: BlockChecker | undefined;
};

export type SparkService = {
  joinQueue(
    principal: AuthPrincipal,
    input: { dateMode?: boolean | undefined },
  ): Promise<JoinQueueResult>;
  leaveQueue(principal: AuthPrincipal): Promise<LeaveQueueResult>;
  getStatus(principal: AuthPrincipal): Promise<SparkStatusResult>;
  skipSession(principal: AuthPrincipal, sessionId: string): Promise<SkipSessionResult>;
  blockUsers(userA: string, userB: string): void;
};

function makePairKey(userA: string, userB: string): string {
  return userA < userB ? `${userA}:${userB}` : `${userB}:${userA}`;
}

export function createSparkService(deps: SparkServiceDependencies): SparkService {
  const sessions = new Map<string, SparkSession>();
  const activeSessionByUser = new Map<string, string>();
  const cooldowns = new Map<string, LeaveCooldownState>();
  const skippedPairs = new Set<string>();
  const localBlockedPairs = new Set<string>();

  async function resolveEligibleUser(uid: string): Promise<SparkFailureReason | null> {
    const user = await deps.users.findById(uid);

    if (user?.isSuspended) {
      return "ACCOUNT_SUSPENDED";
    }

    if (user === null || user.birthDate === null) {
      return "AGE_VERIFICATION_REQUIRED";
    }

    return null;
  }

  function findActiveSession(uid: string): SparkSession | null {
    const sessionId = activeSessionByUser.get(uid);

    if (sessionId === undefined) {
      return null;
    }

    const session = sessions.get(sessionId);

    if (session === undefined || session.state === "ended" || session.state === "cancelled") {
      activeSessionByUser.delete(uid);

      return null;
    }

    return session;
  }

  async function isPairBlocked(userA: string, userB: string): Promise<boolean> {
    if (localBlockedPairs.has(makePairKey(userA, userB))) {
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

  return {
    blockUsers(userA: string, userB: string): void {
      localBlockedPairs.add(makePairKey(userA, userB));
    },

    async joinQueue(
      principal: AuthPrincipal,
      input: { dateMode?: boolean | undefined },
    ): Promise<JoinQueueResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (findActiveSession(uid) !== null) {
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

      for (const candidateId of candidateIds) {
        const pairKey = makePairKey(uid, candidateId);

        if (skippedPairs.has(pairKey) || (await isPairBlocked(uid, candidateId))) {
          excludedPartnerIds.add(candidateId);
        }
      }

      const activeUserIds = new Set<string>(activeSessionByUser.keys());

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
          const concurrentSession = findActiveSession(uid);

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

        sessions.set(session.id, session);
        activeSessionByUser.set(candidate.userId, session.id);
        activeSessionByUser.set(uid, session.id);
        cooldowns.delete(uid);
        cooldowns.delete(candidate.userId);

        return {
          ok: true,
          outcome: { status: "matched", session: toPublicSparkSession(session) },
        };
      }

      const concurrentSession = findActiveSession(uid);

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
      const failure = await resolveEligibleUser(uid);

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
      const failure = await resolveEligibleUser(uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const active = findActiveSession(uid);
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

    async skipSession(principal: AuthPrincipal, sessionId: string): Promise<SkipSessionResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const session = sessions.get(sessionId);

      if (session === undefined || (session.userA !== uid && session.userB !== uid)) {
        return { ok: false, reason: "SPARK_NOT_FOUND" };
      }

      if (session.state === "ended" || session.state === "cancelled") {
        return { ok: true, session: toPublicSparkSession(session) };
      }

      const ended = endSparkSession(session, uid, "skipped", deps.clock().toISOString());

      sessions.set(session.id, ended);
      activeSessionByUser.delete(session.userA);
      activeSessionByUser.delete(session.userB);
      skippedPairs.add(makePairKey(session.userA, session.userB));

      return { ok: true, session: toPublicSparkSession(ended) };
    },
  };
}
