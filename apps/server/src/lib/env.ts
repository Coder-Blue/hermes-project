import * as v from "valibot";

const OptionalNonEmptyString = v.optional(
  v.pipe(
    v.string(),
    v.transform((value) => value.trim()),
    v.transform((value) => (value.length > 0 ? value : undefined)),
  ),
);

const ServerEnvSchema = v.object({
  PORT: v.optional(
    v.pipe(
      v.string(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(65535),
    ),
  ),
  FIREBASE_PROJECT_ID: OptionalNonEmptyString,
  FIREBASE_CLIENT_EMAIL: OptionalNonEmptyString,
  FIREBASE_PRIVATE_KEY: OptionalNonEmptyString,
  FIREBASE_DATABASE_URL: OptionalNonEmptyString,
  FIREBASE_AUTH_EMULATOR_HOST: OptionalNonEmptyString,
  FIRESTORE_EMULATOR_HOST: OptionalNonEmptyString,
  FIREBASE_DATABASE_EMULATOR_HOST: OptionalNonEmptyString,
});

export interface ServerEnv {
  readonly port: number;
  readonly firebaseProjectId: string | undefined;
  readonly firebaseClientEmail: string | undefined;
  readonly firebasePrivateKey: string | undefined;
  readonly firebaseDatabaseUrl: string | undefined;
  readonly hasEmulator: boolean;
}

export interface EnvSource {
  readonly PORT?: string | undefined;
  readonly FIREBASE_PROJECT_ID?: string | undefined;
  readonly FIREBASE_CLIENT_EMAIL?: string | undefined;
  readonly FIREBASE_PRIVATE_KEY?: string | undefined;
  readonly FIREBASE_DATABASE_URL?: string | undefined;
  readonly FIREBASE_AUTH_EMULATOR_HOST?: string | undefined;
  readonly FIRESTORE_EMULATOR_HOST?: string | undefined;
  readonly FIREBASE_DATABASE_EMULATOR_HOST?: string | undefined;
}

/**
 * Parses and normalizes server environment variables.
 */
export function loadServerEnv(source: EnvSource): ServerEnv {
  const parsed = v.parse(ServerEnvSchema, source);
  const rawPrivateKey = parsed.FIREBASE_PRIVATE_KEY;

  return {
    port: parsed.PORT ?? 3000,
    firebaseProjectId: parsed.FIREBASE_PROJECT_ID,
    firebaseClientEmail: parsed.FIREBASE_CLIENT_EMAIL,
    firebasePrivateKey:
      rawPrivateKey !== undefined ? rawPrivateKey.replaceAll("\\n", "\n") : undefined,
    firebaseDatabaseUrl: parsed.FIREBASE_DATABASE_URL,
    hasEmulator: Boolean(
      parsed.FIREBASE_AUTH_EMULATOR_HOST ||
      parsed.FIRESTORE_EMULATOR_HOST ||
      parsed.FIREBASE_DATABASE_EMULATOR_HOST,
    ),
  };
}
