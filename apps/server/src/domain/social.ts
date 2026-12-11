import type { SparkSession } from "./matching.js";
import type { UserRecord } from "./user.js";

export const REPORT_CATEGORIES = [
  "harassment",
  "hate_speech",
  "sexual_content",
  "spam",
  "underage_concern",
  "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export type CanonicalUserPair = {
  userLow: string;
  userHigh: string;
  pairId: string;
};

export type FriendshipRecord = {
  id: string;
  userLow: string;
  userHigh: string;
  createdAt: string;
  removedAt: string | null;
};

export type BlockRecord = {
  blockerId: string;
  blockedId: string;
  createdAt: string;
};

export type ConversationRecord = {
  id: string;
  friendshipId: string;
  userLow: string;
  userHigh: string;
  createdAt: string;
  lastMessageAt: string | null;
};

export type FriendUser = {
  id: string;
  displayName: string | null;
};

export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

export type ReportRecord = {
  id: string;
  reporterId: string;
  reportedUserId: string;
  sparkId: string | null;
  category: ReportCategory;
  description: string;
  status: ReportStatus;
  createdAt: string;
};

export type DomainEvent =
  | {
      type: "friendship.created";
      friendshipId: string;
      conversationId: string;
      userIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "friend.removed";
      friendshipId: string;
      userIds: [string, string];
      removedBy: string;
      reason: "unfriended" | "blocked";
      occurredAt: string;
    };

export function toCanonicalUserPair(userA: string, userB: string): CanonicalUserPair {
  const [userLow, userHigh] = userA < userB ? [userA, userB] : [userB, userA];

  return {
    userLow,
    userHigh,
    pairId: `${userLow}:${userHigh}`,
  };
}

export function toFriendUser(user: UserRecord): FriendUser {
  return {
    id: user.id,
    displayName: user.displayName,
  };
}

export function buildConversationId(friendshipId: string): string {
  return `conv_${friendshipId}`;
}

export function getFriendPartnerId(friendship: FriendshipRecord, userId: string): string | null {
  if (friendship.userLow === userId) {
    return friendship.userHigh;
  }

  if (friendship.userHigh === userId) {
    return friendship.userLow;
  }

  return null;
}

export function isSparkBetweenUsers(session: SparkSession, userA: string, userB: string): boolean {
  return (
    (session.userA === userA && session.userB === userB) ||
    (session.userA === userB && session.userB === userA)
  );
}
