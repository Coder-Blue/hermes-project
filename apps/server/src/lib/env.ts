import * as v from "valibot";
import { DEFAULT_DECISION_WINDOW_SECONDS } from "../domain/decision.js";
import { ServerEnvSchema } from "../schemas/env.schema.js";
import { type FirebaseEnvSource, validateFirebaseEnv } from "./firebase-env.js";

export { DEFAULT_DECISION_WINDOW_SECONDS };

export type ServerEnv = {
  port: number;
  nodeEnv: "development" | "test" | "production";
  allowDevAuth: boolean;
  decisionWindowSeconds: number;
};

export type EnvSource = FirebaseEnvSource & {
  PORT?: string | undefined;
  NODE_ENV?: string | undefined;
  ALLOW_DEV_AUTH?: string | undefined;
  DECISION_WINDOW_SECONDS?: string | undefined;
};

export function loadServerEnv(source: EnvSource): ServerEnv {
  const parsed = v.parse(ServerEnvSchema, source);
  const allowDevAuth = parsed.ALLOW_DEV_AUTH ?? false;
  validateFirebaseEnv(source, parsed.NODE_ENV, allowDevAuth);

  if (allowDevAuth && parsed.NODE_ENV === "production") {
    throw new Error("ALLOW_DEV_AUTH is not permitted when NODE_ENV is production");
  }

  return {
    port: parsed.PORT ?? 3000,
    nodeEnv: parsed.NODE_ENV,
    allowDevAuth,
    decisionWindowSeconds: parsed.DECISION_WINDOW_SECONDS ?? DEFAULT_DECISION_WINDOW_SECONDS,
  };
}
