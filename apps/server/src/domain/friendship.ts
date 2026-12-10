export interface CanonicalPair {
  readonly id: string;
  readonly userLow: string;
  readonly userHigh: string;
}

export interface FriendshipRecord {
  readonly id: string;
  readonly userLow: string;
  readonly userHigh: string;
  readonly createdAt: string;
  readonly removedAt: string | null;
}

export interface BlockRecord {
  readonly id: string;
  readonly blockerId: string;
  readonly blockedId: string;
  readonly createdAt: string;
}

/**
 * Returns deterministic canonical ordering for a user pair.
 */
export function toCanonicalPair(userA: string, userB: string): CanonicalPair {
  if (userA < userB) {
    return {
      id: `${userA}__${userB}`,
      userLow: userA,
      userHigh: userB,
    };
  }

  return {
    id: `${userB}__${userA}`,
    userLow: userB,
    userHigh: userA,
  };
}

/**
 * Extracts the friend's user id from an active friendship record.
 */
export function getOtherFriendId(friendship: FriendshipRecord, userId: string): string | null {
  if (friendship.userLow === userId) {
    return friendship.userHigh;
  }

  if (friendship.userHigh === userId) {
    return friendship.userLow;
  }

  return null;
}

/**
 * Creates a deterministic block document id for a directional block.
 */
export function toBlockId(blockerId: string, blockedId: string): string {
  return `${blockerId}__${blockedId}`;
}
