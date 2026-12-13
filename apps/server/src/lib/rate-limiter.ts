import type {
  Clock,
  RateLimitConsumeInput,
  RateLimitDecision,
  RateLimiter,
} from "../types/runtime.js";

export type InMemoryRateLimiterOptions = {
  clock: Clock;
  maxEntries?: number | undefined;
};

type RateLimitBucket = {
  count: number;
  windowStartMs: number;
  windowMs: number;
};

const DEFAULT_MAX_ENTRIES = 10_000;

function compositeKey(scope: string, key: string): string {
  return `${scope}\u0000${key}`;
}

export function createInMemoryRateLimiter(options: InMemoryRateLimiterOptions): RateLimiter {
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const buckets = new Map<string, RateLimitBucket>();

  function sweepExpired(nowMs: number): void {
    for (const [entryKey, bucket] of buckets) {
      if (nowMs - bucket.windowStartMs >= bucket.windowMs) {
        buckets.delete(entryKey);
      }
    }
  }

  return {
    async consume(input: RateLimitConsumeInput): Promise<RateLimitDecision> {
      const nowMs = options.clock().getTime();
      const windowMs = Math.max(1, input.windowSeconds) * 1000;
      const limit = Math.max(1, input.maxRequests);
      const entryKey = compositeKey(input.scope, input.key);
      const existing = buckets.get(entryKey);

      if (existing === undefined || nowMs - existing.windowStartMs >= existing.windowMs) {
        if (existing === undefined && buckets.size >= maxEntries) {
          sweepExpired(nowMs);
        }

        if (existing === undefined && buckets.size >= maxEntries) {
          const oldestKey = buckets.keys().next().value;

          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }

        const resetAtMs = nowMs + windowMs;
        buckets.set(entryKey, {
          count: 1,
          windowStartMs: nowMs,
          windowMs,
        });

        return {
          allowed: true,
          limit,
          remaining: limit - 1,
          resetAtEpochSeconds: Math.ceil(resetAtMs / 1000),
        };
      }

      const resetAtMs = existing.windowStartMs + existing.windowMs;
      const resetAtEpochSeconds = Math.ceil(resetAtMs / 1000);

      if (existing.count >= limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));

        return {
          allowed: false,
          limit,
          remaining: 0,
          retryAfterSeconds,
          resetAtEpochSeconds,
        };
      }

      existing.count += 1;

      return {
        allowed: true,
        limit,
        remaining: limit - existing.count,
        resetAtEpochSeconds,
      };
    },

    size(): number {
      return buckets.size;
    },
  };
}
