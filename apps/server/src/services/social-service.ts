import type { AuthPrincipal } from "../domain/auth.js";
import {
  type ReportCategory,
  type ReportRecord,
  getFriendPartnerId,
  isSparkBetweenUsers,
  toCanonicalUserPair,
  toFriendUser,
} from "../domain/social.js";
import { resolveEligibleUser } from "./eligibility.js";
import type {
  BlockUserResult,
  CreateReportResult,
  FriendSummary,
  ListBlocksResult,
  ListFriendsPresenceResult,
  ListFriendsResult,
  ListReportsResult,
  RemoveFriendResult,
  RoomBlockEvictor,
  SocialFailureReason,
  SocialService,
  SocialServiceDependencies,
  UnblockUserResult,
} from "../types/services.js";

export type {
  BlockUserResult,
  CreateReportResult,
  FriendSummary,
  ListBlocksResult,
  ListFriendsPresenceResult,
  ListFriendsResult,
  ListReportsResult,
  RemoveFriendResult,
  RoomBlockEvictor,
  SocialFailureReason,
  SocialService,
  SocialServiceDependencies,
  UnblockUserResult,
};

export function createSocialService(deps: SocialServiceDependencies): SocialService {
  async function loadVisibleFriendPartnerIds(uid: string): Promise<string[]> {
    const activeFriendships = await deps.friendships.listByUserId(uid);

    const partnerIds = activeFriendships
      .map((friendship) => getFriendPartnerId(friendship, uid))
      .filter((partnerId): partnerId is string => partnerId !== null);

    const blocked = await Promise.all(
      partnerIds.map((partnerId) => deps.blocks.isBlocked(uid, partnerId)),
    );

    return partnerIds.filter((_partnerId, index) => blocked[index] !== true);
  }

  return {
    async listFriends(principal: AuthPrincipal): Promise<ListFriendsResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const activeFriendships = await deps.friendships.listByUserId(uid);

      if (activeFriendships.length === 0) {
        return { ok: true, friends: [] };
      }

      const visibleFriendships = [];

      for (const friendship of activeFriendships) {
        const partnerId = getFriendPartnerId(friendship, uid);

        if (partnerId !== null && !(await deps.blocks.isBlocked(uid, partnerId))) {
          visibleFriendships.push({ friendship, partnerId });
        }
      }

      const partnerIds = visibleFriendships.map((item) => item.partnerId);

      const [loadedUsers, loadedProfiles] = await Promise.all([
        deps.users.findByIds(partnerIds),
        deps.profiles.findByUserIds(partnerIds),
      ]);

      const usersById = new Map(loadedUsers.map((user) => [user.id, user]));
      const profilesById = new Map(loadedProfiles.map((profile) => [profile.userId, profile]));

      const friends: FriendSummary[] = [];

      for (const item of visibleFriendships) {
        const partner = usersById.get(item.partnerId);

        if (partner === undefined || partner.isSuspended) {
          continue;
        }

        const profile = profilesById.get(item.partnerId);

        friends.push({
          friendshipId: item.friendship.id,
          user: toFriendUser(partner),
          bio: profile?.bio ?? null,
          avatarUrl: profile?.avatarUrl ?? null,
          connectedAt: item.friendship.createdAt,
        });
      }

      return { ok: true, friends };
    },

    async listFriendsPresence(principal: AuthPrincipal): Promise<ListFriendsPresenceResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const partnerIds = await loadVisibleFriendPartnerIds(uid);

      if (partnerIds.length === 0) {
        return { ok: true, presences: [] };
      }

      if (deps.resolvePresences !== undefined) {
        const presences = await deps.resolvePresences(partnerIds);

        return { ok: true, presences };
      }

      const nowIso = deps.clock().toISOString();

      return {
        ok: true,
        presences: partnerIds.map((userId) => ({
          userId,
          online: false,
          updatedAt: nowIso,
          expiresAt: nowIso,
        })),
      };
    },

    async removeFriend(principal: AuthPrincipal, friendId: string): Promise<RemoveFriendResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (friendId === uid) {
        return { ok: false, reason: "CANNOT_FRIEND_SELF" };
      }

      const nowIso = deps.clock().toISOString();
      const removed = await deps.friendships.removeBetweenUsers(uid, friendId, nowIso);

      if (removed !== null && deps.endCallsBetweenUsers !== undefined) {
        await deps.endCallsBetweenUsers(uid, friendId, uid, "unfriended");
      }

      if (removed !== null && deps.onEvent !== undefined) {
        const pair = toCanonicalUserPair(uid, friendId);

        await deps.onEvent({
          type: "friend.removed",
          friendshipId: pair.pairId,
          userIds: [pair.userLow, pair.userHigh],
          removedBy: uid,
          reason: "unfriended",
          occurredAt: nowIso,
        });
      }

      return { ok: true, removed: removed !== null };
    },

    async listBlocks(principal: AuthPrincipal): Promise<ListBlocksResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const blocks = await deps.blocks.listBlockedByUser(uid);

      return { ok: true, blocks };
    },

    async blockUser(
      principal: AuthPrincipal,
      params: { userId: string; idempotencyKey: string },
    ): Promise<BlockUserResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (params.userId === uid) {
        return { ok: false, reason: "CANNOT_BLOCK_SELF" };
      }

      const execution = await deps.idempotency.execute<BlockUserResult>({
        scope: "social.block",
        actorId: uid,
        key: params.idempotencyKey,
        payload: { userId: params.userId },
        async run(): Promise<BlockUserResult> {
          const targetUser = await deps.users.findById(params.userId);

          if (targetUser === null) {
            return { ok: false, reason: "USER_NOT_FOUND" };
          }

          const nowIso = deps.clock().toISOString();

          const blockResult = await deps.blocks.block({
            blockerId: uid,
            blockedId: params.userId,
            createdAt: nowIso,
          });

          const removedFriendship = await deps.friendships.removeBetweenUsers(
            uid,
            params.userId,
            nowIso,
          );

          const endedSpark = await deps.sparks.endActiveBetweenUsers(
            uid,
            params.userId,
            uid,
            "blocked",
            nowIso,
          );

          if (endedSpark !== null && deps.onEvent !== undefined) {
            await deps.onEvent({
              type: "spark.ended",
              sparkId: endedSpark.id,
              endedBy: uid,
              reason: "blocked",
              recipientIds: [endedSpark.userA, endedSpark.userB],
              occurredAt: nowIso,
            });
          }

          if (deps.endCallsBetweenUsers !== undefined) {
            await deps.endCallsBetweenUsers(uid, params.userId, uid, "blocked");
          }

          if (deps.evictFromRooms !== undefined) {
            await deps.evictFromRooms(uid, params.userId);
          }

          if (removedFriendship !== null && deps.onEvent !== undefined) {
            const pair = toCanonicalUserPair(uid, params.userId);

            await deps.onEvent({
              type: "friend.removed",
              friendshipId: pair.pairId,
              userIds: [pair.userLow, pair.userHigh],
              removedBy: uid,
              reason: "blocked",
              occurredAt: nowIso,
            });
          }

          return { ok: true, block: blockResult.record };
        },
      });

      if (!execution.ok) {
        return { ok: false, reason: execution.reason };
      }

      return execution.value;
    },

    async unblockUser(principal: AuthPrincipal, userId: string): Promise<UnblockUserResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (userId === uid) {
        return { ok: false, reason: "CANNOT_BLOCK_SELF" };
      }

      const unblocked = await deps.blocks.unblock(uid, userId);

      return { ok: true, unblocked };
    },

    async createReport(
      principal: AuthPrincipal,
      input: {
        reportedUserId: string;
        category: ReportCategory;
        description: string;
        sparkId?: string | undefined;
      },
    ): Promise<CreateReportResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      if (input.reportedUserId === uid) {
        return { ok: false, reason: "SELF_REPORT_NOT_ALLOWED" };
      }

      const targetUser = await deps.users.findById(input.reportedUserId);

      if (targetUser === null) {
        return { ok: false, reason: "REPORTED_USER_NOT_FOUND" };
      }

      let verifiedSparkId: string | null = null;

      if (input.sparkId !== undefined) {
        const spark = await deps.sparks.findById(input.sparkId);

        if (spark === null) {
          return { ok: false, reason: "SPARK_NOT_FOUND" };
        }

        if (!isSparkBetweenUsers(spark, uid, input.reportedUserId)) {
          return { ok: false, reason: "REPORT_SPARK_FORBIDDEN" };
        }

        verifiedSparkId = spark.id;
      }

      const report: ReportRecord = {
        id: deps.idGenerator(),
        reporterId: uid,
        reportedUserId: input.reportedUserId,
        sparkId: verifiedSparkId,
        category: input.category,
        description: input.description,
        status: "open",
        createdAt: deps.clock().toISOString(),
      };

      await deps.reports.create(report);

      return { ok: true, report };
    },

    async listMyReports(principal: AuthPrincipal): Promise<ListReportsResult> {
      const uid = principal.uid;
      const failure = await resolveEligibleUser(deps.users, uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const reports = await deps.reports.listByReporterId(uid);

      return { ok: true, reports };
    },
  };
}
