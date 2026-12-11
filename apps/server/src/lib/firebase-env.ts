import * as v from "valibot";

const EmulatorHostSchema = v.pipe(
  v.string(),
  v.regex(/^(?:127\.0\.0\.1|localhost):[1-9][0-9]{0,4}$/),
  v.check((host) => Number(host.split(":")[1]) <= 65535),
);

const FirebaseEmulatorEnvSchema = v.object({
  GCLOUD_PROJECT: v.pipe(v.string(), v.regex(/^demo-[a-z0-9-]{1,24}$/)),
  FIREBASE_AUTH_EMULATOR_HOST: EmulatorHostSchema,
  FIRESTORE_EMULATOR_HOST: EmulatorHostSchema,
  FIREBASE_DATABASE_EMULATOR_HOST: EmulatorHostSchema,
});

const FirebaseProductionEnvSchema = v.object({
  FIREBASE_PROJECT_ID: v.pipe(
    v.string(),
    v.regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/),
    v.check((projectId) => !projectId.startsWith("demo-")),
  ),
  FIREBASE_DATABASE_URL: v.optional(
    v.pipe(
      v.string(),
      v.regex(
        /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebaseio\.com|firebasedatabase\.app)\/?$/,
      ),
    ),
  ),
});

export type FirebaseEnvSource = {
  FIREBASE_MODE?: string | undefined;
  FIREBASE_PROJECT_ID?: string | undefined;
  FIREBASE_DATABASE_URL?: string | undefined;
  GCLOUD_PROJECT?: string | undefined;
  FIREBASE_AUTH_EMULATOR_HOST?: string | undefined;
  FIRESTORE_EMULATOR_HOST?: string | undefined;
  FIREBASE_DATABASE_EMULATOR_HOST?: string | undefined;
};

export function validateFirebaseEnv(
  source: FirebaseEnvSource,
  nodeEnv: string,
  allowDevAuth: boolean,
): void {
  const hasEmulatorHost = [
    source.FIREBASE_AUTH_EMULATOR_HOST,
    source.FIRESTORE_EMULATOR_HOST,
    source.FIREBASE_DATABASE_EMULATOR_HOST,
  ].some((host) => host !== undefined);

  const mode = v.parse(
    v.picklist(["disabled", "emulator", "production"]),
    source.FIREBASE_MODE ?? (hasEmulatorHost ? "emulator" : "disabled"),
  );

  if (hasEmulatorHost && mode !== "emulator") {
    throw new Error("Emulator hosts require FIREBASE_MODE=emulator");
  }

  if (mode === "disabled") {
    return;
  }

  if (mode === "production") {
    if (allowDevAuth) {
      throw new Error("Development authentication is not permitted with production Firebase");
    }

    v.parse(FirebaseProductionEnvSchema, source);

    return;
  }

  if (nodeEnv === "production") {
    throw new Error("Firebase emulators are not permitted when NODE_ENV is production");
  }

  const projectId = source.FIREBASE_PROJECT_ID ?? source.GCLOUD_PROJECT;

  if (source.GCLOUD_PROJECT !== undefined && source.GCLOUD_PROJECT !== projectId) {
    throw new Error("Firebase emulator project ids must match");
  }

  v.parse(FirebaseEmulatorEnvSchema, { ...source, GCLOUD_PROJECT: projectId });
}
