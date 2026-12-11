import type { SparkSession } from "./matching.js";
import type {
  BlockRecord,
  CanonicalUserPair,
  ConversationRecord,
  DomainEvent,
  FriendUser,
  FriendshipRecord,
  ReportCategory,
  ReportRecord,
  ReportStatus,
  UserRecord,
} from "../types/domain.js";

export type {
  BlockRecord,
  CanonicalUserPair,
  ConversationRecord,
  DomainEvent,
  FriendUser,
  FriendshipRecord,
  ReportCategory,
  ReportRecord,
  ReportStatus,
};

export const REPORT_CATEGORIES = [
  "harassment",
  "hate_speech",
  "sexual_content",
  "spam",
  "underage_concern",
  "other",
] as const;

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
