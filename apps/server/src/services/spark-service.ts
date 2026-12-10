import * as v from "valibot";
import type { Clock } from "../domain/age-gate.js";
import { type QueueCandidate, selectQueueMatch } from "../domain/date-matching.js";
import { type SparkDecision, hasMutualAcceptance } from "../domain/decision.js";
import {
  type SparkSession,
  activateSpark,
  createMatchedSpark,
  endSpark,
  getSparkPartnerId,
  isSparkParticipant,
} from "../domain/spark-state.js";
import type { IdempotencyStore } from "../lib/idempotency.js";
import { HttpError } from "../middleware/error.js";
import type { RealtimeHub } from "../realtime/hub.js";
import type { ProfileRepository } from "../repositories/profile-repository.js";
import type { QueueRepository } from "../repositories/queue-repository.js";
import type { SocialRepository } from "../repositories/social-repository.js";
import type { SparkRepository } from "../repositories/spark-repository.js";
import type { UserRepository } from "../repositories/user-repository.js";

export type JoinQueueResult =
  | { readonly status: "queued"; readonly dateModeEnabled: boolean }
  | { readonly status: "matched"; readonly session: SparkSession };

export interface SubmitDecisionResult {
  readonly sparkId: string;
  readonly decision: "accepted" | "declined";
  readonly mutual: boolean;
  readonly friendshipId: string | null;
  readonly conversationId: string | null;
}

const CachedDecisionSchema = v.object({
  sparkId: v.string(),
  decision: v.picklist(["accepted", "declined"]),
  mutual: v.boolean(),
  friendshipId: v.nullable(v.string()),
  conversationId: v.nullable(v.string()),
});

export interface SparkService {
  joinQueue(userId: string, dateModeEnabled: boolean): Promise<JoinQueueResult>;
  leaveQueue(userId: string): Promise<void>;
  getCurrentSpark(userId: string): Promise<SparkSession | null>;
  activateSpark(userId: string, sparkId: string): Promise<SparkSession>;
  endSpark(userId: string, sparkId: string): Promise<SparkSession>;
  submitDecision(
    userId: string,
    sparkId: string,
    decision: "accepted" | "declined",
    idempotencyKey: string,
  ): Promise<SubmitDecisionResult>;
}

export interface SparkServiceDependencies {
  readonly users: UserRepository;
  readonly profiles: ProfileRepository;
  readonly queue: QueueRepository;
  readonly sparks: SparkRepository;
  readonly social: SocialRepository;
  readonly hub: RealtimeHub;
  readonly idempotency: IdempotencyStore;
  readonly clock: Clock;
}

async function requireActiveOnboardedUser(users: UserRepository, userId: string): Promise<void> {
  const user = await users.findById(userId);

  if (user === null || user.ageVerifiedAt === null) {
    throw new HttpError(
      403,
      "AGE_VERIFICATION_REQUIRED",
      "Vui lòng xác minh độ tuổi trước khi tham gia Spark.",
    );
  }

  if (user.status === "suspended") {
    throw new HttpError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
  }
}

/**
 * Service managing Spark matchmaking queue, Date mode, call lifecycle, and connect decisions.
 */
export function createSparkService(deps: SparkServiceDependencies): SparkService {
  return {
    async joinQueue(userId: string, dateModeEnabled: boolean): Promise<JoinQueueResult> {
      await requireActiveOnboardedUser(deps.users, userId);

      const activeSpark = await deps.sparks.findActiveForUser(userId);

      if (activeSpark !== null) {
        throw new HttpError(
          409,
          "SPARK_ALREADY_ACTIVE",
          "Bạn đang trong một cuộc trò chuyện khác.",
        );
      }

      const seekerProfile = await deps.profiles.findByUserId(userId);

      if (seekerProfile === null) {
        throw new HttpError(404, "PROFILE_NOT_FOUND", "Không tìm thấy hồ sơ người dùng.");
      }

      const nowIso = deps.clock.nowIso();

      const seeker: QueueCandidate = {
        userId,
        joinedAt: nowIso,
        dateModeEnabled,
        profile: seekerProfile,
        ageYears: 22,
      };

      const waitingEntries = await deps.queue.listWaiting();
      const pool: QueueCandidate[] = [];

      for (const entry of waitingEntries) {
        if (entry.userId === userId) {
          continue;
        }

        const candidateProfile = await deps.profiles.findByUserId(entry.userId);

        if (candidateProfile !== null) {
          pool.push({
            userId: entry.userId,
            joinedAt: entry.joinedAt,
            dateModeEnabled: entry.dateModeEnabled,
            profile: candidateProfile,
            ageYears: 22,
          });
        }
      }

      const blockedUserIds = await deps.social.listBlockedUserIdsFor(userId);

      const selected = selectQueueMatch(seeker, pool, {
        blockedUserIds,
        excludedUserIds: new Set<string>(),
      });

      if (selected === null) {
        await deps.queue.enqueue({
          userId,
          dateModeEnabled,
          joinedAt: nowIso,
        });

        return { status: "queued", dateModeEnabled };
      }

      await Promise.all([deps.queue.dequeue(userId), deps.queue.dequeue(selected.userId)]);

      const session = createMatchedSpark(
        crypto.randomUUID(),
        userId,
        selected.userId,
        dateModeEnabled && selected.dateModeEnabled,
        nowIso,
      );

      await deps.sparks.save(session);

      deps.hub.sendToUser(userId, {
        version: 1,
        type: "spark.matched",
        sparkId: session.id,
        partnerId: selected.userId,
        isInitiator: true,
      });

      deps.hub.sendToUser(selected.userId, {
        version: 1,
        type: "spark.matched",
        sparkId: session.id,
        partnerId: userId,
        isInitiator: false,
      });

      return { status: "matched", session };
    },

    async leaveQueue(userId: string): Promise<void> {
      await deps.queue.dequeue(userId);
    },

    async getCurrentSpark(userId: string): Promise<SparkSession | null> {
      return deps.sparks.findActiveForUser(userId);
    },

    async activateSpark(userId: string, sparkId: string): Promise<SparkSession> {
      const existing = await deps.sparks.findById(sparkId);

      if (existing === null) {
        throw new HttpError(404, "SPARK_NOT_FOUND", "Không tìm thấy phiên Spark.");
      }

      if (!isSparkParticipant(existing, userId)) {
        throw new HttpError(403, "SPARK_FORBIDDEN", "Bạn không thuộc phiên Spark này.");
      }

      const transition = activateSpark(existing, deps.clock.nowIso());

      if (!transition.ok) {
        throw new HttpError(409, transition.code, transition.message);
      }

      await deps.sparks.save(transition.session);

      deps.hub.sendToUsers([existing.userA, existing.userB], {
        version: 1,
        type: "spark.activated",
        sparkId: existing.id,
      });

      return transition.session;
    },

    async endSpark(userId: string, sparkId: string): Promise<SparkSession> {
      const existing = await deps.sparks.findById(sparkId);

      if (existing === null) {
        throw new HttpError(404, "SPARK_NOT_FOUND", "Không tìm thấy phiên Spark.");
      }

      if (!isSparkParticipant(existing, userId)) {
        throw new HttpError(403, "SPARK_FORBIDDEN", "Bạn không thuộc phiên Spark này.");
      }

      const transition = endSpark(existing, userId, "user_left", deps.clock.nowIso());

      if (!transition.ok) {
        throw new HttpError(409, transition.code, transition.message);
      }

      await deps.sparks.save(transition.session);

      const partnerId = getSparkPartnerId(existing, userId);

      if (partnerId !== null) {
        deps.hub.sendToUser(partnerId, {
          version: 1,
          type: "spark.ended",
          sparkId: existing.id,
          reason: "partner_left",
        });
      }

      return transition.session;
    },

    async submitDecision(
      userId: string,
      sparkId: string,
      decision: "accepted" | "declined",
      idempotencyKey: string,
    ): Promise<SubmitDecisionResult> {
      const scopeKey = `decision:${userId}:${sparkId}:${idempotencyKey}`;
      const cached = await deps.idempotency.get(scopeKey);

      if (cached !== null) {
        return v.parse(CachedDecisionSchema, JSON.parse(cached));
      }

      const spark = await deps.sparks.findById(sparkId);

      if (spark === null) {
        throw new HttpError(404, "SPARK_NOT_FOUND", "Không tìm thấy phiên Spark.");
      }

      const partnerId = getSparkPartnerId(spark, userId);

      if (partnerId === null) {
        throw new HttpError(403, "SPARK_FORBIDDEN", "Bạn không thuộc phiên Spark này.");
      }

      const nowIso = deps.clock.nowIso();

      const record: SparkDecision = {
        sparkId,
        userId,
        decision,
        decidedAt: nowIso,
      };

      await deps.sparks.saveDecision(record);

      let result: SubmitDecisionResult = {
        sparkId,
        decision,
        mutual: false,
        friendshipId: null,
        conversationId: null,
      };

      if (decision === "accepted") {
        const allDecisions = await deps.sparks.listDecisions(sparkId);

        const partnerDecision = allDecisions.find((item) => item.userId === partnerId) ?? null;

        const isBlocked = await deps.social.isBlockedEitherWay(userId, partnerId);

        if (!isBlocked && hasMutualAcceptance(record, partnerDecision)) {
          const created = await deps.social.createFriendshipAndConversation(
            userId,
            partnerId,
            nowIso,
          );

          result = {
            sparkId,
            decision,
            mutual: true,
            friendshipId: created.friendship.id,
            conversationId: created.conversation.id,
          };

          deps.hub.sendToUser(userId, {
            version: 1,
            type: "spark.mutual_connect",
            sparkId,
            friendshipId: created.friendship.id,
            conversationId: created.conversation.id,
            partnerId,
          });

          deps.hub.sendToUser(partnerId, {
            version: 1,
            type: "spark.mutual_connect",
            sparkId,
            friendshipId: created.friendship.id,
            conversationId: created.conversation.id,
            partnerId: userId,
          });
        }
      }

      await deps.idempotency.set(scopeKey, JSON.stringify(result));

      return result;
    },
  };
}
