export type Clock = () => Date;

export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429 | 500 | 503;

export type ValidationIssue = {
  path: string;
  message: string;
};

export type AppError = Error & {
  status: ErrorStatus;
  code: string;
  details: ValidationIssue[] | undefined;
};

export type PersistenceMode = "memory" | "firestore";

export type FirebaseEnvSource = {
  FIREBASE_MODE?: string | undefined;
  FIREBASE_PROJECT_ID?: string | undefined;
  FIREBASE_DATABASE_URL?: string | undefined;
  GCLOUD_PROJECT?: string | undefined;
  FIREBASE_AUTH_EMULATOR_HOST?: string | undefined;
  FIRESTORE_EMULATOR_HOST?: string | undefined;
  FIREBASE_DATABASE_EMULATOR_HOST?: string | undefined;
};

export type EnvSource = FirebaseEnvSource & {
  LIVEKIT_URL?: string | undefined;
  LIVEKIT_API_KEY?: string | undefined;
  LIVEKIT_API_SECRET?: string | undefined;
  PORT?: string | undefined;
  NODE_ENV?: string | undefined;
  ALLOW_DEV_AUTH?: string | undefined;
  DECISION_WINDOW_SECONDS?: string | undefined;
  CALL_RING_TIMEOUT_SECONDS?: string | undefined;
  MAX_BODY_BYTES?: string | undefined;
  PERSISTENCE?: string | undefined;
  TURN_URLS?: string | undefined;
  TURN_SECRET?: string | undefined;
  TURN_TTL_SECONDS?: string | undefined;
  STUN_URLS?: string | undefined;
  TURN_PROVIDER?: string | undefined;
  TURN_KEY_ID?: string | undefined;
  TURN_KEY_API_TOKEN?: string | undefined;
  REDIS_URL?: string | undefined;
  CRON_SECRET?: string | undefined;
};

export type ServerEnv = {
  port: number;
  nodeEnv: "development" | "test" | "production";
  allowDevAuth: boolean;
  decisionWindowSeconds: number;
  callRingTimeoutSeconds: number;
  maxBodyBytes: number;
  persistence: PersistenceMode;
  redisUrl: string | null;
  cronSecret: string | null;
};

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

export type RateLimitPolicy = {
  scope: string;
  maxRequests: number;
  windowSeconds: number;
};

export type RateLimitConsumeInput = {
  scope: string;
  key: string;
  maxRequests: number;
  windowSeconds: number;
};

export type RateLimitDecision =
  | {
      allowed: true;
      limit: number;
      remaining: number;
      resetAtEpochSeconds: number;
    }
  | {
      allowed: false;
      limit: number;
      remaining: 0;
      retryAfterSeconds: number;
      resetAtEpochSeconds: number;
    };

export type RateLimiter = {
  consume(input: RateLimitConsumeInput): Promise<RateLimitDecision>;
  size(): number;
};

export type ReadinessProbe = () => Promise<Record<string, boolean>>;

export type MetricsRegistry = {
  record(method: string, route: string, status: number, durationMs: number): void;
  render(): string;
  size(): number;
  reset(): void;
};

export type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: ValidationIssue[];
  };
};
