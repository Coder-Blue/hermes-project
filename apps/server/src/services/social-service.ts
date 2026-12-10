import * as v from "valibot";
import type { Clock } from "../domain/age-gate.js";
import { type BlockRecord, getOtherFriendId } from "../domain/friendship.js";
import type { ReportCategory, ReportRecord } from "../domain/moderation.js";
import { endSpark, getSparkPartnerId } from "../domain/spark-state.js";
import type { IdempotencyStore } from "../lib/idempotency.js";
import { HttpError } from "../middleware/error.js";
import type { RealtimeHub } from "../realtime/hub.js";
import type { ProfileRepository } from "../repositories/profile-repository.js";
import type { QueueRepository } from "../repositories/queue-repository.js";
import type { RoomRepository } from "../repositories/room-repository.js";
import type { SocialRepository } from "../repositories/social-repository.js";
import type { SparkRepository } from "../repositories/spark-repository.js";

const CachedBlockSchema = v.object({
  id: v.string(),
  blockerId: v.string(),
  blockedId: v.string(),
  createdAt: v.string(),
});

export interface FriendSummary {
  readonly friendshipId: string;
  readonly friendUserId: string;
  readonly displayName: string;
  readonly avatarKey: string | null;
  readonly online: boolean;
  readonly lastSeenAt: string | null;
  readonly createdAt: string;
}

export interface CreateReportInput {
  readonly reportedId: string;
  readonly sparkId: string | null;
  readonly category: ReportCategory;
  readonly description: string;
}

export interface SocialService {
  listFriends(userId: string): Promise<readonly FriendSummary[]>;
  removeFriend(userId: string, friendId: string): Promise<void>;
  blockUser(blockerId: string, blockedId: string, idempotencyKey: string): Promise<BlockRecord>;
  unblockUser(blockerId: string, blockedId: string): Promise<void>;
  listBlocks(userId: string): Promise<readonly BlockRecord[]>;
  createReport(reporterId: string, input: CreateReportInput): Promise<ReportRecord>;
  listOwnReports(reporterId: string): Promise<readonly ReportRecord[]>;
}

export interface SocialServiceDependencies {
  readonly social: SocialRepository;
  readonly profiles: ProfileRepository;
  readonly queue: QueueRepository;
  readonly sparks: SparkRepository;
  readonly rooms: RoomRepository;
  readonly hub: RealtimeHub;
  readonly idempotency: IdempotencyStore;
  readonly clock: Clock;
}

/**
 * Service handling friends, immediate bidirectional blocks, and moderation reports.
 */
export function createSocialService(deps: SocialServiceDependencies): SocialService {
  return {
    async listFriends(userId: string): Promise<readonly FriendSummary[]> {
      const friendships = await deps.social.listFriendshipsForUser(userId);
      const summaries: FriendSummary[] = [];

      for (const friendship of friendships) {
        const friendId = getOtherFriendId(friendship, userId);

        if (friendId === null) {
          continue;
        }

        const [profile, presence] = await Promise.all([
          deps.profiles.findByUserId(friendId),
          deps.queue.getPresence(friendId),
        ]);

        summaries.push({
          friendshipId: friendship.id,
          friendUserId: friendId,
          displayName: profile?.displayName ?? "Người dùng Hermes",
          avatarKey: profile?.avatarKey ?? null,
          online: presence?.online ?? false,
          lastSeenAt: presence?.lastSeenAt ?? null,
          createdAt: friendship.createdAt,
        });
      }

      return summaries;
    },

    async removeFriend(userId: string, friendId: string): Promise<void> {
      const removed = await deps.social.removeFriendship(userId, friendId, deps.clock.nowIso());

      if (!removed) {
        throw new HttpError(404, "FRIENDSHIP_NOT_FOUND", "Không tìm thấy kết nối bạn bè.");
      }
    },

    async blockUser(
      blockerId: string,
      blockedId: string,
      idempotencyKey: string,
    ): Promise<BlockRecord> {
      if (blockerId === blockedId) {
        throw new HttpError(400, "CANNOT_BLOCK_SELF", "Không thể tự chặn chính mình.");
      }

      const scopeKey = `block:${blockerId}:${blockedId}:${idempotencyKey}`;
      const cached = await deps.idempotency.get(scopeKey);

      if (cached !== null) {
        return v.parse(CachedBlockSchema, JSON.parse(cached));
      }

      const nowIso = deps.clock.nowIso();
      const record = await deps.social.addBlock(blockerId, blockedId, nowIso);

      // Immediately terminate any active Spark between the pair.
      const activeSpark = await deps.sparks.findActiveForUser(blockerId);

      if (activeSpark !== null && getSparkPartnerId(activeSpark, blockerId) === blockedId) {
        const ended = endSpark(activeSpark, blockerId, "blocked", nowIso);

        if (ended.ok) {
          await deps.sparks.save(ended.session);
          deps.hub.sendToUsers([blockerId, blockedId], {
            version: 1,
            type: "spark.ended",
            sparkId: activeSpark.id,
            reason: "blocked",
          });
        }
      }

      // Immediately evict the blocked user from shared active Rooms.
      const blockerRooms = await deps.rooms.listActiveRoomsForUser(blockerId);

      for (const room of blockerRooms) {
        const participants = await deps.rooms.listParticipants(room.id);

        const blockedParticipant = participants.find(
          (p) => p.userId === blockedId && p.state === "joined",
        );

        if (blockedParticipant !== undefined) {
          await deps.rooms.saveParticipant({
            ...blockedParticipant,
            state: "left",
            leftAt: nowIso,
          });

          const notifyIds: string[] = [blockedId];

          for (const participant of participants) {
            if (participant.state === "joined" && participant.userId !== blockedId) {
              notifyIds.push(participant.userId);
            }
          }

          deps.hub.sendToUsers(notifyIds, {
            version: 1,
            type: "room.evicted",
            roomId: room.id,
            userId: blockedId,
            reason: "blocked",
          });
        }
      }

      await deps.idempotency.set(scopeKey, JSON.stringify(record));

      return record;
    },

    async unblockUser(blockerId: string, blockedId: string): Promise<void> {
      const removed = await deps.social.removeBlock(blockerId, blockedId);

      if (!removed) {
        throw new HttpError(
          404,
          "BLOCK_NOT_FOUND",
          "Người dùng này không nằm trong danh sách chặn.",
        );
      }
    },

    async listBlocks(userId: string): Promise<readonly BlockRecord[]> {
      return deps.social.listBlockedByUser(userId);
    },

    async createReport(reporterId: string, input: CreateReportInput): Promise<ReportRecord> {
      if (reporterId === input.reportedId) {
        throw new HttpError(400, "CANNOT_REPORT_SELF", "Không thể tự báo cáo chính mình.");
      }

      const report: ReportRecord = {
        id: crypto.randomUUID(),
        reporterId,
        reportedId: input.reportedId,
        sparkId: input.sparkId,
        category: input.category,
        description: input.description,
        status: "open",
        createdAt: deps.clock.nowIso(),
      };

      await deps.social.createReport(report);

      return report;
    },

    async listOwnReports(reporterId: string): Promise<readonly ReportRecord[]> {
      return deps.social.listReportsByReporter(reporterId);
    },
  };
}
