import * as v from "valibot";

const BooleanFlagSchema = v.pipe(
  v.picklist(["true", "false"]),
  v.transform((value) => value === "true"),
);

export const ServerEnvSchema = v.object({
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
  DECISION_WINDOW_SECONDS: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(86400),
    ),
  ),
  CALL_RING_TIMEOUT_SECONDS: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(5),
      v.maxValue(300),
    ),
  ),
  MAX_BODY_BYTES: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(1024),
      v.maxValue(1048576),
    ),
  ),
  PERSISTENCE: v.optional(v.picklist(["memory", "firestore"])),
  REDIS_URL: v.optional(v.pipe(v.string(), v.minLength(1))),
  CRON_SECRET: v.optional(v.pipe(v.string(), v.minLength(16))),
});
