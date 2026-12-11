import * as v from "valibot";

export const FirebaseModeSchema = v.picklist(["disabled", "emulator", "production"]);

const EmulatorHostSchema = v.pipe(
  v.string(),
  v.regex(/^(?:127\.0\.0\.1|localhost):[1-9][0-9]{0,4}$/),
  v.check((host) => Number(host.split(":")[1]) <= 65535),
);

export const FirebaseEmulatorEnvSchema = v.object({
  GCLOUD_PROJECT: v.pipe(v.string(), v.regex(/^demo-[a-z0-9-]{1,24}$/)),
  FIREBASE_AUTH_EMULATOR_HOST: EmulatorHostSchema,
  FIRESTORE_EMULATOR_HOST: EmulatorHostSchema,
  FIREBASE_DATABASE_EMULATOR_HOST: EmulatorHostSchema,
});

export const FirebaseProductionEnvSchema = v.object({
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
