import type { Context } from "hono";
import { HttpError } from "../middleware/error.js";

/**
 * Extracts and validates the required Idempotency-Key header.
 */
export function requireIdempotencyKey(c: Context): string {
  const raw = c.req.header("Idempotency-Key")?.trim();

  if (raw === undefined || raw.length === 0 || raw.length > 128) {
    throw new HttpError(
      400,
      "MISSING_IDEMPOTENCY_KEY",
      "Thiếu hoặc không hợp lệ tiêu đề Idempotency-Key.",
    );
  }

  return raw;
}

export interface IdempotencyRecord<TValue> {
  readonly status: number;
  readonly body: TValue;
}

export interface IdempotencyStore {
  get(scopeKey: string): Promise<string | null>;
  set(scopeKey: string, serializedResult: string): Promise<void>;
}

/**
 * In-memory idempotency store scoped per user, operation, and key.
 */
export function createInMemoryIdempotencyStore(): IdempotencyStore {
  const entries = new Map<string, string>();

  return {
    async get(scopeKey: string): Promise<string | null> {
      return entries.get(scopeKey) ?? null;
    },

    async set(scopeKey: string, serializedResult: string): Promise<void> {
      entries.set(scopeKey, serializedResult);
    },
  };
}
