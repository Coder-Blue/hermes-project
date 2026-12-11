import { describe, expect, it } from "vitest";
import type { QueueEntry, UserPresence } from "../../src/domain/matching.js";
import {
  DEFAULT_QUEUE_ENTRY_TTL_MS,
  decodePresence,
  decodeQueueEntry,
  encodePresence,
  encodeQueueEntry,
  isLeaseExpired,
  validateQueueEntryTtlMs,
  validateRealtimeUserId,
} from "../../src/repositories/firebase/realtime-records.js";

const joinedAt = "2026-06-01T00:00:00.000Z";
const expiresAt = "2026-06-01T00:05:00.000Z";

const queueEntry: QueueEntry = {
  userId: "alice",
  joinedAt,
  dateMode: true,
};

const storedQueueEntry = {
  joined_at: joinedAt,
  date_mode: true,
  expires_at: expiresAt,
};

const presence: UserPresence = {
  userId: "alice",
  online: true,
  updatedAt: joinedAt,
  expiresAt: "2026-06-01T00:01:00.000Z",
};

const storedPresence = {
  online: true,
  updated_at: joinedAt,
  expires_at: "2026-06-01T00:01:00.000Z",
};

describe("Realtime Database record boundary", () => {
  it("maps queue entries to snake_case ephemeral records with a lease timestamp", () => {
    const encoded = encodeQueueEntry(queueEntry, DEFAULT_QUEUE_ENTRY_TTL_MS);

    expect(encoded).toEqual(storedQueueEntry);
    expect(encoded).not.toHaveProperty("userId");
    expect(encoded).not.toHaveProperty("user_id");
  });

  it("derives queue identity from the snapshot key and ignores forged fields", () => {
    const decoded = decodeQueueEntry({
      key: "alice",
      exists: () => true,
      val: () => ({
        ...storedQueueEntry,
        user_id: "forged-user",
        birth_date: "2000-01-01",
        spark_history: ["spark-1"],
      }),
    });

    expect(decoded).toEqual({
      entry: queueEntry,
      expiresAt,
    });
  });

  it("maps presence records with lease timestamps and ignores forged fields", () => {
    const encoded = encodePresence(presence);

    expect(encoded).toEqual(storedPresence);
    expect(encoded).not.toHaveProperty("userId");

    const decoded = decodePresence("alice", {
      exists: () => true,
      val: () => ({
        ...storedPresence,
        user_id: "forged-user",
        private_token: "secret-value",
      }),
    });

    expect(decoded).toEqual(presence);
  });

  it("returns null for absent snapshots and rejects corrupt stored records safely", () => {
    expect(
      decodeQueueEntry({
        key: "alice",
        exists: () => false,
        val: () => null,
      }),
    ).toBeNull();

    expect(
      decodePresence("alice", {
        exists: () => false,
        val: () => null,
      }),
    ).toBeNull();

    expect(() =>
      decodeQueueEntry({
        key: null,
        exists: () => true,
        val: () => storedQueueEntry,
      }),
    ).toThrow("Không thể đọc dữ liệu hàng đợi.");

    expect(() =>
      decodeQueueEntry({
        key: "alice",
        exists: () => true,
        val: () => ({ joined_at: "not-a-timestamp", date_mode: "private-corrupt-flag" }),
      }),
    ).toThrow("Không thể đọc dữ liệu hàng đợi.");

    expect(() =>
      decodePresence("alice", {
        exists: () => true,
        val: () => ({
          online: true,
          updated_at: "2026-06-01T00:02:00.000Z",
          expires_at: "2026-06-01T00:01:00.000Z",
        }),
      }),
    ).toThrow("Không thể đọc dữ liệu trạng thái trực tuyến.");
  });

  it("rejects invalid user ids, TTL durations, and malformed write inputs", () => {
    for (const unsafeId of [
      "",
      ".",
      "..",
      "a/b",
      "a.b",
      "a$b",
      "a#b",
      "a[0]",
      "a]0",
      "__reserved__",
      "u\u0000",
      "x".repeat(129),
    ]) {
      expect(() => validateRealtimeUserId(unsafeId)).toThrow("Mã người dùng không hợp lệ.");
    }

    for (const badTtl of [0, -100, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER]) {
      expect(() => validateQueueEntryTtlMs(badTtl)).toThrow("Thời hạn mục hàng đợi không hợp lệ.");
    }

    expect(() =>
      encodeQueueEntry({ ...queueEntry, joinedAt: "invalid-date" }, DEFAULT_QUEUE_ENTRY_TTL_MS),
    ).toThrow("Dữ liệu hàng đợi không hợp lệ.");

    expect(() =>
      encodePresence({
        ...presence,
        updatedAt: "2026-06-01T00:02:00.000Z",
        expiresAt: "2026-06-01T00:01:00.000Z",
      }),
    ).toThrow("Dữ liệu trạng thái trực tuyến không hợp lệ.");
  });

  it("evaluates lease expiry inclusively at the deadline", () => {
    const deadlineMs = Date.parse("2026-06-01T00:01:00.000Z");

    expect(isLeaseExpired("2026-06-01T00:01:00.000Z", deadlineMs - 1)).toBe(false);
    expect(isLeaseExpired("2026-06-01T00:01:00.000Z", deadlineMs)).toBe(true);
    expect(isLeaseExpired("2026-06-01T00:01:00.000Z", deadlineMs + 1)).toBe(true);
  });
});
