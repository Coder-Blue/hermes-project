import * as v from "valibot";
import { DEFAULT_CALL_RING_TIMEOUT_SECONDS } from "../domain/call.js";
import { DEFAULT_DECISION_WINDOW_SECONDS } from "../domain/decision.js";
import { ServerEnvSchema } from "../schemas/env.schema.js";
import type { EnvSource, ServerEnv } from "../types/runtime.js";
import { validateFirebaseEnv } from "./firebase-env.js";

export type { EnvSource, ServerEnv };

export const DEFAULT_MAX_BODY_BYTES = 65_536;

export { DEFAULT_CALL_RING_TIMEOUT_SECONDS, DEFAULT_DECISION_WINDOW_SECONDS };

export function loadServerEnv(source: EnvSource): ServerEnv {
  const parsed = v.parse(ServerEnvSchema, source);
  const allowDevAuth = parsed.ALLOW_DEV_AUTH ?? false;
  const firebaseMode = validateFirebaseEnv(source, parsed.NODE_ENV, allowDevAuth);
  const persistence = parsed.PERSISTENCE ?? "memory";

  if (allowDevAuth && parsed.NODE_ENV === "production") {
    throw new Error("ALLOW_DEV_AUTH is not permitted when NODE_ENV is production");
  }

  if (firebaseMode === "production" && persistence !== "firestore") {
    throw new Error("PERSISTENCE=firestore is required when FIREBASE_MODE=production");
  }

  if (persistence === "firestore" && firebaseMode === "disabled") {
    throw new Error("PERSISTENCE=firestore requires FIREBASE_MODE=emulator or production");
  }

  return {
    port: parsed.PORT ?? 3000,
    nodeEnv: parsed.NODE_ENV,
    allowDevAuth,
    decisionWindowSeconds: parsed.DECISION_WINDOW_SECONDS ?? DEFAULT_DECISION_WINDOW_SECONDS,
    callRingTimeoutSeconds: parsed.CALL_RING_TIMEOUT_SECONDS ?? DEFAULT_CALL_RING_TIMEOUT_SECONDS,
    maxBodyBytes: parsed.MAX_BODY_BYTES ?? DEFAULT_MAX_BODY_BYTES,
    persistence,
    redisUrl: parsed.REDIS_URL ?? null,
    cronSecret: parsed.CRON_SECRET ?? null,
  };
}
