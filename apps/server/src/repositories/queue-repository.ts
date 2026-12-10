import type { Database } from "firebase-admin/database";
import * as v from "valibot";

export interface QueueEntry {
  readonly userId: string;
  readonly dateModeEnabled: boolean;
  readonly joinedAt: string;
}

export interface PresenceRecord {
  readonly userId: string;
  readonly online: boolean;
  readonly lastSeenAt: string;
}

const QueueEntrySchema = v.object({
  user_id: v.string(),
  date_mode_enabled: v.boolean(),
  joined_at: v.string(),
});

const PresenceSchema = v.object({
  user_id: v.string(),
  online: v.boolean(),
  last_seen_at: v.string(),
});

export interface QueueRepository {
  enqueue(entry: QueueEntry): Promise<void>;
  dequeue(userId: string): Promise<void>;
  listWaiting(): Promise<readonly QueueEntry[]>;
  setPresence(record: PresenceRecord): Promise<void>;
  getPresence(userId: string): Promise<PresenceRecord | null>;
}

/**
 * Firebase Realtime Database repository for ephemeral queue and presence state.
 */
export function createRtdbQueueRepository(database: Database): QueueRepository {
  const queueRef = database.ref("spark_queue");
  const presenceRef = database.ref("presence");

  return {
    async enqueue(entry: QueueEntry): Promise<void> {
      await queueRef.child(entry.userId).set({
        user_id: entry.userId,
        date_mode_enabled: entry.dateModeEnabled,
        joined_at: entry.joinedAt,
      });
    },

    async dequeue(userId: string): Promise<void> {
      await queueRef.child(userId).remove();
    },

    async listWaiting(): Promise<readonly QueueEntry[]> {
      const snapshot = await queueRef.get();

      if (!snapshot.exists()) {
        return [];
      }

      const entries: QueueEntry[] = [];

      snapshot.forEach((child) => {
        const parsed = v.safeParse(QueueEntrySchema, child.val());

        if (parsed.success) {
          entries.push({
            userId: parsed.output.user_id,
            dateModeEnabled: parsed.output.date_mode_enabled,
            joinedAt: parsed.output.joined_at,
          });
        }

        return false;
      });

      return entries;
    },

    async setPresence(record: PresenceRecord): Promise<void> {
      await presenceRef.child(record.userId).set({
        user_id: record.userId,
        online: record.online,
        last_seen_at: record.lastSeenAt,
      });
    },

    async getPresence(userId: string): Promise<PresenceRecord | null> {
      const snapshot = await presenceRef.child(userId).get();

      if (!snapshot.exists()) {
        return null;
      }

      const parsed = v.safeParse(PresenceSchema, snapshot.val());

      if (!parsed.success) {
        return null;
      }

      return {
        userId: parsed.output.user_id,
        online: parsed.output.online,
        lastSeenAt: parsed.output.last_seen_at,
      };
    },
  };
}

/**
 * In-memory queue and presence repository for unit and route tests.
 */
export function createInMemoryQueueRepository(): QueueRepository {
  const queue = new Map<string, QueueEntry>();
  const presence = new Map<string, PresenceRecord>();

  return {
    async enqueue(entry: QueueEntry): Promise<void> {
      queue.set(entry.userId, entry);
    },

    async dequeue(userId: string): Promise<void> {
      queue.delete(userId);
    },

    async listWaiting(): Promise<readonly QueueEntry[]> {
      return [...queue.values()];
    },

    async setPresence(record: PresenceRecord): Promise<void> {
      presence.set(record.userId, record);
    },

    async getPresence(userId: string): Promise<PresenceRecord | null> {
      return presence.get(userId) ?? null;
    },
  };
}
