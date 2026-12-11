import type { QueueEntry, UserPresence } from "../domain/matching.js";

export type QueueListOptions = {
  dateMode?: boolean | undefined;
};

export type QueueRepository = {
  enqueue(entry: QueueEntry): Promise<void>;
  dequeue(userId: string): Promise<boolean>;
  claim(userId: string): Promise<boolean>;
  listWaiting(options?: QueueListOptions): Promise<QueueEntry[]>;
  setPresence(presence: UserPresence): Promise<void>;
  getPresence(userId: string): Promise<UserPresence | null>;
};

function cloneQueueEntry(entry: QueueEntry): QueueEntry {
  return {
    userId: entry.userId,
    joinedAt: entry.joinedAt,
    dateMode: entry.dateMode,
  };
}

function clonePresence(presence: UserPresence): UserPresence {
  return {
    userId: presence.userId,
    online: presence.online,
    updatedAt: presence.updatedAt,
    expiresAt: presence.expiresAt,
  };
}

export function createInMemoryQueueRepository(
  initialEntries: readonly QueueEntry[] = [],
): QueueRepository {
  const queueStore = new Map<string, QueueEntry>(
    initialEntries.map((entry) => [entry.userId, cloneQueueEntry(entry)]),
  );

  const presenceStore = new Map<string, UserPresence>();

  return {
    async enqueue(entry: QueueEntry): Promise<void> {
      queueStore.set(entry.userId, cloneQueueEntry(entry));
    },

    async dequeue(userId: string): Promise<boolean> {
      return queueStore.delete(userId);
    },

    async claim(userId: string): Promise<boolean> {
      if (!queueStore.has(userId)) {
        return false;
      }

      return queueStore.delete(userId);
    },

    async listWaiting(options?: QueueListOptions): Promise<QueueEntry[]> {
      const entries = [...queueStore.values()]
        .filter((entry) =>
          options?.dateMode === undefined ? true : entry.dateMode === options.dateMode,
        )
        .toSorted((a, b) => a.joinedAt.localeCompare(b.joinedAt));

      return entries.map(cloneQueueEntry);
    },

    async setPresence(presence: UserPresence): Promise<void> {
      presenceStore.set(presence.userId, clonePresence(presence));
    },

    async getPresence(userId: string): Promise<UserPresence | null> {
      const found = presenceStore.get(userId);

      return found === undefined ? null : clonePresence(found);
    },
  };
}
