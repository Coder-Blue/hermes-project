import type { DataSnapshot, OnDisconnect, Reference } from "firebase-admin/database";
import * as v from "valibot";
import type { QueueEntry, UserPresence } from "../../domain/matching.js";
import { appError } from "../../lib/app-error.js";
import { type Clock, systemClock } from "../../lib/clock.js";
import {
  RealtimePresenceRecordSchema,
  RealtimeQueueRecordSchema,
} from "../../schemas/realtime-database.schema.js";
import type { QueueListOptions, QueueRepository } from "../queue-repository.js";
import {
  DEFAULT_QUEUE_ENTRY_TTL_MS,
  type RealtimeStoredRecord,
  decodePresence,
  decodeQueueEntry,
  encodePresence,
  encodeQueueEntry,
  isLeaseExpired,
  validateQueueEntryTtlMs,
  validateRealtimeUserId,
  withRealtimeBoundary,
} from "./realtime-records.js";

export type RealtimeChildSnapshot = Pick<DataSnapshot, "exists" | "key" | "val">;

export type RealtimeCollectionSnapshot = RealtimeChildSnapshot & {
  forEach(action: (child: RealtimeChildSnapshot) => boolean | void): boolean;
};

export type RealtimeTransactionUpdate = NonNullable<Parameters<Reference["transaction"]>[0]>;

export type RealtimeReferenceClient = {
  get(): Promise<RealtimeCollectionSnapshot>;
  set(value: RealtimeStoredRecord): Promise<void>;
  remove(): Promise<void>;
  onDisconnect(): Pick<OnDisconnect, "remove" | "cancel">;
  transaction(
    transactionUpdate: RealtimeTransactionUpdate,
    onComplete?: undefined,
    applyLocally?: boolean,
  ): Promise<{ committed: boolean }>;
};

export type RealtimeDatabaseClient = {
  ref(path?: string): RealtimeReferenceClient;
};

export type RealtimeQueueRepositoryOptions = {
  clock?: Clock | undefined;
  queueEntryTtlMs?: number | undefined;
};

export function createRealtimeQueueRepository(
  db: RealtimeDatabaseClient,
  options: RealtimeQueueRepositoryOptions = {},
): QueueRepository {
  const clock = options.clock ?? systemClock;

  const queueEntryTtlMs = validateQueueEntryTtlMs(
    options.queueEntryTtlMs ?? DEFAULT_QUEUE_ENTRY_TTL_MS,
  );

  async function takeUnexpiredQueueEntry(rawUserId: string): Promise<boolean> {
    const userId = validateRealtimeUserId(rawUserId);
    const nowMs = clock().getTime();

    return withRealtimeBoundary(async () => {
      let claimedActive = false;
      let sawCorrupt = false;

      const result = await db.ref(`queue/${userId}`).transaction(
        (current) => {
          claimedActive = false;
          sawCorrupt = false;

          if (current === null) {
            return null;
          }

          const parsed = v.safeParse(RealtimeQueueRecordSchema, current);

          if (!parsed.success) {
            sawCorrupt = true;

            return;
          }

          if (isLeaseExpired(parsed.output.expires_at, nowMs)) {
            return null;
          }

          claimedActive = true;

          return null;
        },
        undefined,
        false,
      );

      if (sawCorrupt) {
        throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu hàng đợi.");
      }

      return result.committed && claimedActive;
    });
  }

  async function purgeStaleQueueEntry(userId: string, nowMs: number): Promise<void> {
    await db.ref(`queue/${userId}`).transaction(
      (current) => {
        if (current === null) {
          return null;
        }

        const parsed = v.safeParse(RealtimeQueueRecordSchema, current);

        if (!parsed.success || !isLeaseExpired(parsed.output.expires_at, nowMs)) {
          return;
        }

        return null;
      },
      undefined,
      false,
    );
  }

  async function purgeStalePresence(userId: string, nowMs: number): Promise<void> {
    await db.ref(`presence/${userId}`).transaction(
      (current) => {
        if (current === null) {
          return null;
        }

        const parsed = v.safeParse(RealtimePresenceRecordSchema, current);

        if (!parsed.success || !isLeaseExpired(parsed.output.expires_at, nowMs)) {
          return;
        }

        return null;
      },
      undefined,
      false,
    );
  }

  return {
    async enqueue(entry: QueueEntry): Promise<void> {
      const userId = validateRealtimeUserId(entry.userId);
      const encoded = encodeQueueEntry(entry, queueEntryTtlMs);

      await withRealtimeBoundary(async () => {
        await db.ref(`queue/${userId}`).set(encoded);
      });
    },

    dequeue(userId: string): Promise<boolean> {
      return takeUnexpiredQueueEntry(userId);
    },

    claim(userId: string): Promise<boolean> {
      return takeUnexpiredQueueEntry(userId);
    },

    async listWaiting(listOptions?: QueueListOptions): Promise<QueueEntry[]> {
      const nowMs = clock().getTime();

      return withRealtimeBoundary(async () => {
        const snapshot = await db.ref("queue").get();

        if (!snapshot.exists()) {
          return [];
        }

        const activeEntries: QueueEntry[] = [];
        const staleUserIds: string[] = [];

        snapshot.forEach((child) => {
          const decoded = decodeQueueEntry(child);

          if (decoded === null) {
            return;
          }

          if (isLeaseExpired(decoded.expiresAt, nowMs)) {
            staleUserIds.push(decoded.entry.userId);

            return;
          }

          if (
            listOptions?.dateMode === undefined ||
            decoded.entry.dateMode === listOptions.dateMode
          ) {
            activeEntries.push(decoded.entry);
          }
        });

        await Promise.all(staleUserIds.map((userId) => purgeStaleQueueEntry(userId, nowMs)));

        return activeEntries.toSorted(
          (left, right) =>
            left.joinedAt.localeCompare(right.joinedAt) || left.userId.localeCompare(right.userId),
        );
      });
    },

    async setPresence(presence: UserPresence): Promise<void> {
      const userId = validateRealtimeUserId(presence.userId);
      const encoded = encodePresence(presence);
      const nowMs = clock().getTime();

      await withRealtimeBoundary(async () => {
        const reference = db.ref(`presence/${userId}`);

        if (presence.online) {
          await reference.onDisconnect().remove();
          await reference.set(encoded);

          return;
        }

        await reference.onDisconnect().cancel();

        if (isLeaseExpired(encoded.expires_at, nowMs)) {
          await reference.remove();

          return;
        }

        await reference.set(encoded);
      });
    },

    async getPresence(rawUserId: string): Promise<UserPresence | null> {
      const userId = validateRealtimeUserId(rawUserId);
      const nowMs = clock().getTime();

      return withRealtimeBoundary(async () => {
        const snapshot = await db.ref(`presence/${userId}`).get();
        const decoded = decodePresence(userId, snapshot);

        if (decoded === null) {
          return null;
        }

        if (isLeaseExpired(decoded.expiresAt, nowMs)) {
          await purgeStalePresence(userId, nowMs);

          return null;
        }

        return decoded;
      });
    },
  };
}
