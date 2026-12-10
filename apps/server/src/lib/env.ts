import * as v from "valibot";
import { type FirebaseEnvSource, validateFirebaseEnv } from "./firebase-env.js";

const BooleanFlagSchema = v.pipe(
  v.picklist(["true", "false"]),
  v.transform((value) => value === "true"),
);

const ServerEnvSchema = v.object({
  PORT: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(65535),
    ),
  ),
  NODE_ENV: v.optional(v.picklist(["development", "test", "production"]), "production"),
  ALLOW_DEV_AUTH: v.optional(BooleanFlagSchema),
});

export type ServerEnv = {
  port: number;
  nodeEnv: "development" | "test" | "production";
  allowDevAuth: boolean;
};

export type EnvSource = FirebaseEnvSource & {
  PORT?: string | undefined;
  NODE_ENV?: string | undefined;
  ALLOW_DEV_AUTH?: string | undefined;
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
  };
}
