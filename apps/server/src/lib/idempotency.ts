import { createHash } from "node:crypto";
import type { Clock } from "./clock.js";

export const DEFAULT_IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_IDEMPOTENCY_MAX_ENTRIES = 10_000;

export type IdempotencyScalar = string | number | boolean | null;

export type IdempotencyPayload = {
  readonly [key: string]: IdempotencyScalar | undefined;
};

export type IdempotencyStoreOptions = {
  clock: Clock;
  ttlMs?: number | undefined;
  maxEntries?: number | undefined;
};

export type IdempotencyRunResult<T> =
  | { ok: true; value: T; replayed: boolean }
  | { ok: false; reason: "IDEMPOTENCY_KEY_REUSED" };

type StoredEntry = {
  fingerprint: string;
  serializedValue: string;
  expiresAtMs: number;
};

type InFlightEntry = {
  fingerprint: string;
  promise: Promise<string>;
};

export type IdempotencyStore = {
  execute<T>(params: {
    scope: string;
    actorId: string;
    key: string;
    payload: IdempotencyPayload;
    run: () => Promise<T>;
  }): Promise<IdempotencyRunResult<T>>;
  seedCorruptEntry(scope: string, actorId: string, key: string, fingerprint: string): void;
  size(): number;
};

function canonicalize(payload: IdempotencyPayload): string {
  const keys = Object.keys(payload).toSorted();

  const pairs = keys.flatMap((key) => {
    const field = payload[key];

    if (field === undefined) {
      return [];
    }

    return [`${JSON.stringify(key)}:${JSON.stringify(field)}`];
  });

  return `{${pairs.join(",")}}`;
}

export function computeRequestFingerprint(payload: IdempotencyPayload): string {
  return createHash("sha256").update(canonicalize(payload)).digest("hex");
}

function makeCompositeKey(scope: string, actorId: string, key: string): string {
  return `${scope}:${actorId}:${key}`;
}

export function createIdempotencyStore(options: IdempotencyStoreOptions): IdempotencyStore {
  const ttlMs = options.ttlMs ?? DEFAULT_IDEMPOTENCY_TTL_MS;
  const maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_IDEMPOTENCY_MAX_ENTRIES);
  const entries = new Map<string, StoredEntry>();
  const inFlight = new Map<string, InFlightEntry>();

  function pruneExpired(nowMs: number): void {
    for (const [compositeKey, entry] of entries) {
      if (nowMs >= entry.expiresAtMs) {
        entries.delete(compositeKey);
      }
    }
  }

  function evictIfNeeded(): void {
    while (entries.size >= maxEntries) {
      const oldestKey = entries.keys().next().value;

      if (oldestKey === undefined) {
        break;
      }

      entries.delete(oldestKey);
    }
  }

  function tryReadCached<T>(
    compositeKey: string,
    fingerprint: string,
    nowMs: number,
  ): IdempotencyRunResult<T> | null {
    const existing = entries.get(compositeKey);

    if (existing === undefined) {
      return null;
    }

    if (nowMs >= existing.expiresAtMs) {
      entries.delete(compositeKey);

      return null;
    }

    if (existing.fingerprint !== fingerprint) {
      return { ok: false, reason: "IDEMPOTENCY_KEY_REUSED" };
    }

    try {
      // SAFETY: Serialized entries were written exclusively by JSON.stringify(result) for the same scope and fingerprint.
      const parsed = JSON.parse(existing.serializedValue) as T;

      return { ok: true, value: parsed, replayed: true };
    } catch {
      entries.delete(compositeKey);

      return null;
    }
  }

  return {
    async execute<T>(params: {
      scope: string;
      actorId: string;
      key: string;
      payload: IdempotencyPayload;
      run: () => Promise<T>;
    }): Promise<IdempotencyRunResult<T>> {
      const compositeKey = makeCompositeKey(params.scope, params.actorId, params.key);
      const fingerprint = computeRequestFingerprint(params.payload);
      const nowMs = options.clock().getTime();

      const cached = tryReadCached<T>(compositeKey, fingerprint, nowMs);

      if (cached !== null) {
        return cached;
      }

      const active = inFlight.get(compositeKey);

      if (active !== undefined) {
        if (active.fingerprint !== fingerprint) {
          return { ok: false, reason: "IDEMPOTENCY_KEY_REUSED" };
        }

        const serialized = await active.promise;

        // SAFETY: In-flight promise resolves to JSON.stringify(result) produced by the matching scope and fingerprint.
        const sharedResult = JSON.parse(serialized) as T;

        return { ok: true, value: sharedResult, replayed: true };
      }

      const executionPromise = params.run().then((result) => JSON.stringify(result));
      inFlight.set(compositeKey, { fingerprint, promise: executionPromise });

      try {
        const serializedValue = await executionPromise;
        const completedNowMs = options.clock().getTime();

        pruneExpired(completedNowMs);
        evictIfNeeded();

        entries.set(compositeKey, {
          fingerprint,
          serializedValue,
          expiresAtMs: completedNowMs + ttlMs,
        });

        // SAFETY: serializedValue was just produced by JSON.stringify(result) from params.run().
        const freshResult = JSON.parse(serializedValue) as T;

        return { ok: true, value: freshResult, replayed: false };
      } finally {
        inFlight.delete(compositeKey);
      }
    },

    seedCorruptEntry(scope: string, actorId: string, key: string, fingerprint: string): void {
      const compositeKey = makeCompositeKey(scope, actorId, key);

      entries.set(compositeKey, {
        fingerprint,
        serializedValue: "{corrupt-json",
        expiresAtMs: options.clock().getTime() + ttlMs,
      });
    },

    size(): number {
      return entries.size;
    },
  };
}
