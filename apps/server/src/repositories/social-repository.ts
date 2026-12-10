import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import type { ConversationRecord } from "../domain/conversation.js";
import {
  type BlockRecord,
  type FriendshipRecord,
  toBlockId,
  toCanonicalPair,
} from "../domain/friendship.js";
import type { ReportRecord } from "../domain/moderation.js";

const FriendshipSchema = v.object({
  id: v.string(),
  user_low: v.string(),
  user_high: v.string(),
  created_at: v.string(),
  removed_at: v.nullable(v.string()),
});

const BlockSchema = v.object({
  id: v.string(),
  blocker_id: v.string(),
  blocked_id: v.string(),
  created_at: v.string(),
});

const ReportSchema = v.object({
  id: v.string(),
  reporter_id: v.string(),
  reported_id: v.string(),
  spark_id: v.nullable(v.string()),
  category: v.picklist([
    "harassment",
    "inappropriate_media",
    "underage_suspicion",
    "spam",
    "other",
  ]),
  description: v.string(),
  status: v.picklist(["open", "reviewing", "resolved"]),
  created_at: v.string(),
});

export interface FriendshipCreationResult {
  readonly friendship: FriendshipRecord;
  readonly conversation: ConversationRecord;
  readonly createdNew: boolean;
}

export interface SocialRepository {
  createFriendshipAndConversation(
    userA: string,
    userB: string,
    nowIso: string,
  ): Promise<FriendshipCreationResult>;
  listFriendshipsForUser(userId: string): Promise<readonly FriendshipRecord[]>;
  areFriends(userA: string, userB: string): Promise<boolean>;
  removeFriendship(userA: string, userB: string, nowIso: string): Promise<boolean>;
  addBlock(blockerId: string, blockedId: string, nowIso: string): Promise<BlockRecord>;
  removeBlock(blockerId: string, blockedId: string): Promise<boolean>;
  listBlockedByUser(userId: string): Promise<readonly BlockRecord[]>;
  listBlockedUserIdsFor(userId: string): Promise<ReadonlySet<string>>;
  isBlockedEitherWay(userA: string, userB: string): Promise<boolean>;
  createReport(report: ReportRecord): Promise<void>;
  listReportsByReporter(reporterId: string): Promise<readonly ReportRecord[]>;
}

function mapFriendship(raw: v.InferOutput<typeof FriendshipSchema>): FriendshipRecord {
  return {
    id: raw.id,
    userLow: raw.user_low,
    userHigh: raw.user_high,
    createdAt: raw.created_at,
    removedAt: raw.removed_at,
  };
}

function mapBlock(raw: v.InferOutput<typeof BlockSchema>): BlockRecord {
  return {
    id: raw.id,
    blockerId: raw.blocker_id,
    blockedId: raw.blocked_id,
    createdAt: raw.created_at,
  };
}

function mapReport(raw: v.InferOutput<typeof ReportSchema>): ReportRecord {
  return {
    id: raw.id,
    reporterId: raw.reporter_id,
    reportedId: raw.reported_id,
    sparkId: raw.spark_id,
    category: raw.category,
    description: raw.description,
    status: raw.status,
    createdAt: raw.created_at,
  };
}

/**
 * Firestore-backed repository for friendships, blocks, and reports.
 */
export function createFirestoreSocialRepository(firestore: Firestore): SocialRepository {
  const friendships = firestore.collection("friendships");
  const conversations = firestore.collection("conversations");
  const blocks = firestore.collection("blocks");
  const reports = firestore.collection("reports");

  return {
    async createFriendshipAndConversation(
      userA: string,
      userB: string,
      nowIso: string,
    ): Promise<FriendshipCreationResult> {
      const pair = toCanonicalPair(userA, userB);
      const friendshipRef = friendships.doc(pair.id);
      const conversationRef = conversations.doc(pair.id);

      return firestore.runTransaction(async (tx) => {
        const existingSnap = await tx.get(friendshipRef);

        if (existingSnap.exists) {
          const existing = mapFriendship(v.parse(FriendshipSchema, existingSnap.data()));

          if (existing.removedAt === null) {
            return {
              friendship: existing,
              conversation: {
                id: pair.id,
                friendshipId: pair.id,
                userLow: pair.userLow,
                userHigh: pair.userHigh,
                lastMessageAt: null,
                createdAt: existing.createdAt,
              },
              createdNew: false,
            };
          }
        }

        const friendship: FriendshipRecord = {
          id: pair.id,
          userLow: pair.userLow,
          userHigh: pair.userHigh,
          createdAt: nowIso,
          removedAt: null,
        };

        const conversation: ConversationRecord = {
          id: pair.id,
          friendshipId: pair.id,
          userLow: pair.userLow,
          userHigh: pair.userHigh,
          lastMessageAt: null,
          createdAt: nowIso,
        };

        tx.set(friendshipRef, {
          id: friendship.id,
          user_low: friendship.userLow,
          user_high: friendship.userHigh,
          created_at: friendship.createdAt,
          removed_at: null,
        });

        tx.set(
          conversationRef,
          {
            id: conversation.id,
            friendship_id: conversation.friendshipId,
            user_low: conversation.userLow,
            user_high: conversation.userHigh,
            last_message_at: null,
            created_at: conversation.createdAt,
          },
          { merge: true },
        );

        return { friendship, conversation, createdNew: true };
      });
    },

    async listFriendshipsForUser(userId: string): Promise<readonly FriendshipRecord[]> {
      const [asLow, asHigh] = await Promise.all([
        friendships.where("user_low", "==", userId).where("removed_at", "==", null).get(),
        friendships.where("user_high", "==", userId).where("removed_at", "==", null).get(),
      ]);

      const docs = [...asLow.docs, ...asHigh.docs];

      return docs.map((doc) => mapFriendship(v.parse(FriendshipSchema, doc.data())));
    },

    async areFriends(userA: string, userB: string): Promise<boolean> {
      const pair = toCanonicalPair(userA, userB);
      const snapshot = await friendships.doc(pair.id).get();

      if (!snapshot.exists) {
        return false;
      }

      const parsed = mapFriendship(v.parse(FriendshipSchema, snapshot.data()));

      return parsed.removedAt === null;
    },

    async removeFriendship(userA: string, userB: string, nowIso: string): Promise<boolean> {
      const pair = toCanonicalPair(userA, userB);
      const ref = friendships.doc(pair.id);
      const snapshot = await ref.get();

      if (!snapshot.exists) {
        return false;
      }

      const parsed = mapFriendship(v.parse(FriendshipSchema, snapshot.data()));

      if (parsed.removedAt !== null) {
        return false;
      }

      await ref.update({ removed_at: nowIso });

      return true;
    },

    async addBlock(blockerId: string, blockedId: string, nowIso: string): Promise<BlockRecord> {
      const blockId = toBlockId(blockerId, blockedId);
      const pair = toCanonicalPair(blockerId, blockedId);
      const blockRef = blocks.doc(blockId);
      const friendshipRef = friendships.doc(pair.id);

      const record: BlockRecord = {
        id: blockId,
        blockerId,
        blockedId,
        createdAt: nowIso,
      };

      await firestore.runTransaction(async (tx) => {
        const friendshipSnap = await tx.get(friendshipRef);

        tx.set(blockRef, {
          id: record.id,
          blocker_id: record.blockerId,
          blocked_id: record.blockedId,
          created_at: record.createdAt,
        });

        if (friendshipSnap.exists) {
          tx.update(friendshipRef, { removed_at: nowIso });
        }
      });

      return record;
    },

    async removeBlock(blockerId: string, blockedId: string): Promise<boolean> {
      const ref = blocks.doc(toBlockId(blockerId, blockedId));
      const snap = await ref.get();

      if (!snap.exists) {
        return false;
      }

      await ref.delete();

      return true;
    },

    async listBlockedByUser(userId: string): Promise<readonly BlockRecord[]> {
      const snap = await blocks.where("blocker_id", "==", userId).get();

      return snap.docs.map((doc) => mapBlock(v.parse(BlockSchema, doc.data())));
    },

    async listBlockedUserIdsFor(userId: string): Promise<ReadonlySet<string>> {
      const [outgoing, incoming] = await Promise.all([
        blocks.where("blocker_id", "==", userId).get(),
        blocks.where("blocked_id", "==", userId).get(),
      ]);

      const blocked = new Set<string>();

      for (const doc of outgoing.docs) {
        const parsed = mapBlock(v.parse(BlockSchema, doc.data()));

        blocked.add(parsed.blockedId);
      }

      for (const doc of incoming.docs) {
        const parsed = mapBlock(v.parse(BlockSchema, doc.data()));

        blocked.add(parsed.blockerId);
      }

      return blocked;
    },

    async isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
      const [ab, ba] = await Promise.all([
        blocks.doc(toBlockId(userA, userB)).get(),
        blocks.doc(toBlockId(userB, userA)).get(),
      ]);

      return ab.exists || ba.exists;
    },

    async createReport(report: ReportRecord): Promise<void> {
      await reports.doc(report.id).set({
        id: report.id,
        reporter_id: report.reporterId,
        reported_id: report.reportedId,
        spark_id: report.sparkId,
        category: report.category,
        description: report.description,
        status: report.status,
        created_at: report.createdAt,
      });
    },

    async listReportsByReporter(reporterId: string): Promise<readonly ReportRecord[]> {
      const snap = await reports.where("reporter_id", "==", reporterId).get();

      return snap.docs.map((doc) => mapReport(v.parse(ReportSchema, doc.data())));
    },
  };
}

/**
 * In-memory social repository for unit and route tests.
 */
export function createInMemorySocialRepository(
  conversationsStore?: Map<string, ConversationRecord>,
): SocialRepository {
  const friendships = new Map<string, FriendshipRecord>();

  const conversations = conversationsStore ?? new Map<string, ConversationRecord>();

  const blocks = new Map<string, BlockRecord>();
  const reports = new Map<string, ReportRecord>();

  return {
    async createFriendshipAndConversation(
      userA: string,
      userB: string,
      nowIso: string,
    ): Promise<FriendshipCreationResult> {
      const pair = toCanonicalPair(userA, userB);
      const existing = friendships.get(pair.id);

      if (existing !== undefined && existing.removedAt === null) {
        const existingConv = conversations.get(pair.id) ?? {
          id: pair.id,
          friendshipId: pair.id,
          userLow: pair.userLow,
          userHigh: pair.userHigh,
          lastMessageAt: null,
          createdAt: existing.createdAt,
        };

        return {
          friendship: existing,
          conversation: existingConv,
          createdNew: false,
        };
      }

      const friendship: FriendshipRecord = {
        id: pair.id,
        userLow: pair.userLow,
        userHigh: pair.userHigh,
        createdAt: nowIso,
        removedAt: null,
      };

      const conversation: ConversationRecord = {
        id: pair.id,
        friendshipId: pair.id,
        userLow: pair.userLow,
        userHigh: pair.userHigh,
        lastMessageAt: null,
        createdAt: nowIso,
      };

      friendships.set(pair.id, friendship);
      conversations.set(pair.id, conversation);

      return { friendship, conversation, createdNew: true };
    },

    async listFriendshipsForUser(userId: string): Promise<readonly FriendshipRecord[]> {
      const result: FriendshipRecord[] = [];

      for (const friendship of friendships.values()) {
        if (
          friendship.removedAt === null &&
          (friendship.userLow === userId || friendship.userHigh === userId)
        ) {
          result.push(friendship);
        }
      }

      return result;
    },

    async areFriends(userA: string, userB: string): Promise<boolean> {
      const pair = toCanonicalPair(userA, userB);
      const existing = friendships.get(pair.id);

      return existing !== undefined && existing.removedAt === null;
    },

    async removeFriendship(userA: string, userB: string, nowIso: string): Promise<boolean> {
      const pair = toCanonicalPair(userA, userB);
      const existing = friendships.get(pair.id);

      if (existing === undefined || existing.removedAt !== null) {
        return false;
      }

      friendships.set(pair.id, { ...existing, removedAt: nowIso });

      return true;
    },

    async addBlock(blockerId: string, blockedId: string, nowIso: string): Promise<BlockRecord> {
      const blockId = toBlockId(blockerId, blockedId);
      const pair = toCanonicalPair(blockerId, blockedId);

      const record: BlockRecord = {
        id: blockId,
        blockerId,
        blockedId,
        createdAt: nowIso,
      };

      blocks.set(blockId, record);

      const existingFriendship = friendships.get(pair.id);

      if (existingFriendship !== undefined && existingFriendship.removedAt === null) {
        friendships.set(pair.id, { ...existingFriendship, removedAt: nowIso });
      }

      return record;
    },

    async removeBlock(blockerId: string, blockedId: string): Promise<boolean> {
      return blocks.delete(toBlockId(blockerId, blockedId));
    },

    async listBlockedByUser(userId: string): Promise<readonly BlockRecord[]> {
      const result: BlockRecord[] = [];

      for (const block of blocks.values()) {
        if (block.blockerId === userId) {
          result.push(block);
        }
      }

      return result;
    },

    async listBlockedUserIdsFor(userId: string): Promise<ReadonlySet<string>> {
      const blocked = new Set<string>();

      for (const block of blocks.values()) {
        if (block.blockerId === userId) {
          blocked.add(block.blockedId);
        } else if (block.blockedId === userId) {
          blocked.add(block.blockerId);
        }
      }

      return blocked;
    },

    async isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
      return blocks.has(toBlockId(userA, userB)) || blocks.has(toBlockId(userB, userA));
    },

    async createReport(report: ReportRecord): Promise<void> {
      reports.set(report.id, report);
    },

    async listReportsByReporter(reporterId: string): Promise<readonly ReportRecord[]> {
      const result: ReportRecord[] = [];

      for (const report of reports.values()) {
        if (report.reporterId === reporterId) {
          result.push(report);
        }
      }

      return result;
    },
  };
}
