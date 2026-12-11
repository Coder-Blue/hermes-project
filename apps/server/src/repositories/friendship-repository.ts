import { type FriendshipRecord, toCanonicalUserPair } from "../domain/social.js";

export type CreateFriendshipResult = {
  created: boolean;
  friendship: FriendshipRecord;
};

export type FriendshipRepository = {
  findByUsers(userA: string, userB: string): Promise<FriendshipRecord | null>;
  listByUserId(userId: string): Promise<FriendshipRecord[]>;
  createIfAbsent(friendship: FriendshipRecord): Promise<CreateFriendshipResult>;
  removeBetweenUsers(
    userA: string,
    userB: string,
    removedAt: string,
  ): Promise<FriendshipRecord | null>;
};

function cloneFriendship(record: FriendshipRecord): FriendshipRecord {
  return { ...record };
}

export function createInMemoryFriendshipRepository(
  initialFriendships: readonly FriendshipRecord[] = [],
): FriendshipRepository {
  const store = new Map<string, FriendshipRecord>(
    initialFriendships.map((item) => [item.id, cloneFriendship(item)]),
  );

  return {
    async findByUsers(userA: string, userB: string): Promise<FriendshipRecord | null> {
      const { pairId } = toCanonicalUserPair(userA, userB);
      const found = store.get(pairId);

      if (found === undefined || found.removedAt !== null) {
        return null;
      }

      return cloneFriendship(found);
    },

    async listByUserId(userId: string): Promise<FriendshipRecord[]> {
      return [...store.values()]
        .filter(
          (item) =>
            item.removedAt === null && (item.userLow === userId || item.userHigh === userId),
        )
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(cloneFriendship);
    },

    async createIfAbsent(friendship: FriendshipRecord): Promise<CreateFriendshipResult> {
      const { userLow, userHigh, pairId } = toCanonicalUserPair(
        friendship.userLow,
        friendship.userHigh,
      );

      const existing = store.get(pairId);

      if (existing !== undefined && existing.removedAt === null) {
        return { created: false, friendship: cloneFriendship(existing) };
      }

      const normalized: FriendshipRecord = {
        id: pairId,
        userLow,
        userHigh,
        createdAt: friendship.createdAt,
        removedAt: null,
      };

      store.set(pairId, cloneFriendship(normalized));

      return { created: true, friendship: cloneFriendship(normalized) };
    },

    async removeBetweenUsers(
      userA: string,
      userB: string,
      removedAt: string,
    ): Promise<FriendshipRecord | null> {
      const { pairId } = toCanonicalUserPair(userA, userB);
      const existing = store.get(pairId);

      if (existing === undefined || existing.removedAt !== null) {
        return null;
      }

      const updated: FriendshipRecord = {
        ...existing,
        removedAt,
      };

      store.set(pairId, cloneFriendship(updated));

      return cloneFriendship(updated);
    },
  };
}
