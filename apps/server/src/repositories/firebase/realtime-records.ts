import type { DataSnapshot } from "firebase-admin/database";
import * as v from "valibot";
import type { QueueEntry, UserPresence } from "../../domain/matching.js";
import { appError, isAppError } from "../../lib/app-error.js";
import {
  type RealtimePresenceRecord,
  RealtimePresenceRecordSchema,
  type RealtimeQueueRecord,
  RealtimeQueueRecordSchema,
  RealtimeQueueTtlMsSchema,
  RealtimeUserIdSchema,
} from "../../schemas/realtime-database.schema.js";

export const DEFAULT_QUEUE_ENTRY_TTL_MS = 300_000;

export type RealtimeStoredRecord = RealtimeQueueRecord | RealtimePresenceRecord;

export function validateRealtimeUserId(id: string): string {
  const parsed = v.safeParse(RealtimeUserIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_USER_ID", "Mã người dùng không hợp lệ.");
  }

  return parsed.output;
}

export function validateQueueEntryTtlMs(ttlMs: number): number {
  const parsed = v.safeParse(RealtimeQueueTtlMsSchema, ttlMs);

  if (!parsed.success) {
    throw appError(400, "INVALID_QUEUE_TTL", "Thời hạn mục hàng đợi không hợp lệ.");
  }

  return parsed.output;
}

export function isLeaseExpired(expiresAtIso: string, nowMs: number): boolean {
  return Date.parse(expiresAtIso) <= nowMs;
}

export function encodeQueueEntry(entry: QueueEntry, ttlMs: number): RealtimeQueueRecord {
  const validTtlMs = validateQueueEntryTtlMs(ttlMs);
  const joinedAtMs = Date.parse(entry.joinedAt);

  const expiresAt = Number.isFinite(joinedAtMs)
    ? new Date(joinedAtMs + validTtlMs).toISOString()
    : "";

  const parsed = v.safeParse(RealtimeQueueRecordSchema, {
    joined_at: entry.joinedAt,
    date_mode: entry.dateMode,
    expires_at: expiresAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_QUEUE_DATA", "Dữ liệu hàng đợi không hợp lệ.");
  }

  return parsed.output;
}

export function decodeQueueEntry(
  snapshot: Pick<DataSnapshot, "exists" | "key" | "val">,
): { entry: QueueEntry; expiresAt: string } | null {
  if (!snapshot.exists()) {
    return null;
  }

  const parsedKey = v.safeParse(RealtimeUserIdSchema, snapshot.key);
  const parsedValue = v.safeParse(RealtimeQueueRecordSchema, snapshot.val());

  if (!parsedKey.success || !parsedValue.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu hàng đợi.");
  }

  const record = parsedValue.output;

  return {
    entry: {
      userId: parsedKey.output,
      joinedAt: record.joined_at,
      dateMode: record.date_mode,
    },
    expiresAt: record.expires_at,
  };
}

export function encodePresence(presence: UserPresence): RealtimePresenceRecord {
  const parsed = v.safeParse(RealtimePresenceRecordSchema, {
    online: presence.online,
    updated_at: presence.updatedAt,
    expires_at: presence.expiresAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_PRESENCE_DATA", "Dữ liệu trạng thái trực tuyến không hợp lệ.");
  }

  return parsed.output;
}

export function decodePresence(
  userId: string,
  snapshot: Pick<DataSnapshot, "exists" | "val">,
): UserPresence | null {
  if (!snapshot.exists()) {
    return null;
  }

  const parsed = v.safeParse(RealtimePresenceRecordSchema, snapshot.val());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu trạng thái trực tuyến.");
  }

  const record = parsed.output;

  return {
    userId,
    online: record.online,
    updatedAt: record.updated_at,
    expiresAt: record.expires_at,
  };
}

export async function withRealtimeBoundary<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }

    throw appError(
      503,
      "PERSISTENCE_UNAVAILABLE",
      "Dịch vụ lưu trữ tạm thời không khả dụng. Vui lòng thử lại.",
    );
  }
}
