import * as v from "valibot";

import { FirebaseRepositoryError } from "./errors.js";

const projectIdSchema = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/));

const emulatorHostSchema = v.pipe(
  v.string(),
  v.regex(/^(localhost|127\.0\.0\.1):[1-9][0-9]{0,4}$/),
  v.check((host) => Number(host.split(":")[1]) <= 65535),
);

const databaseUrlSchema = v.pipe(
  v.string(),
  v.regex(/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)\/?$/),
);

const bucketSchema = v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9._-]{1,220}[a-z0-9]$/));

const firebaseConfigSchema = v.variant("mode", [
  v.object({
    mode: v.literal("emulator"),
    projectId: v.pipe(projectIdSchema, v.startsWith("demo-")),
    databaseUrl: v.optional(databaseUrlSchema),
    firestoreHost: emulatorHostSchema,
    authHost: emulatorHostSchema,
    databaseHost: emulatorHostSchema,
    storageHost: v.optional(emulatorHostSchema),
    storageBucket: v.optional(bucketSchema),
    googleStorageHost: v.optional(
      v.pipe(v.string(), v.regex(/^http:\/\/(localhost|127\.0\.0\.1):[1-9][0-9]{0,4}$/)),
    ),
    nodeEnvironment: v.optional(
      v.pipe(
        v.string(),
        v.check((value) => value !== "production"),
      ),
    ),
  }),
  v.object({
    mode: v.literal("production"),
    projectId: v.pipe(
      projectIdSchema,
      v.check((value) => !value.startsWith("demo-")),
    ),
    databaseUrl: databaseUrlSchema,
    firestoreHost: v.optional(v.never()),
    authHost: v.optional(v.never()),
    databaseHost: v.optional(v.never()),
    storageHost: v.optional(v.never()),
    googleStorageHost: v.optional(v.never()),
    storageBucket: v.optional(bucketSchema),
  }),
]);

export function readFirebaseConfig(environment: NodeJS.ProcessEnv) {
  const result = v.safeParse(firebaseConfigSchema, {
    mode: environment.FIREBASE_MODE,
    projectId: environment.FIREBASE_PROJECT_ID,
    databaseUrl: environment.FIREBASE_DATABASE_URL,
    firestoreHost: environment.FIRESTORE_EMULATOR_HOST,
    authHost: environment.FIREBASE_AUTH_EMULATOR_HOST,
    databaseHost: environment.FIREBASE_DATABASE_EMULATOR_HOST,
    storageHost: environment.FIREBASE_STORAGE_EMULATOR_HOST,
    googleStorageHost: environment.STORAGE_EMULATOR_HOST,
    storageBucket: environment.FIREBASE_STORAGE_BUCKET,
    nodeEnvironment: environment.NODE_ENV,
  });

  if (!result.success) {
    throw new FirebaseRepositoryError("FIREBASE_CONFIG_INVALID");
  }

  const config = result.output;
  const emulatorDatabaseUrl = `https://${config.projectId}-default-rtdb.firebaseio.com`;

  if (
    config.mode === "emulator" &&
    config.googleStorageHost &&
    config.googleStorageHost !== `http://${config.storageHost}`
  )
    throw new FirebaseRepositoryError("FIREBASE_CONFIG_INVALID");

  if (
    config.mode === "emulator" &&
    config.storageBucket &&
    (!config.storageHost || config.storageBucket !== `${config.projectId}.firebasestorage.app`)
  ) {
    throw new FirebaseRepositoryError("FIREBASE_CONFIG_INVALID");
  }

  if (
    config.mode === "emulator" &&
    config.databaseUrl &&
    config.databaseUrl !== emulatorDatabaseUrl
  ) {
    throw new FirebaseRepositoryError("FIREBASE_CONFIG_INVALID");
  }

  return { ...config, databaseUrl: config.databaseUrl ?? emulatorDatabaseUrl };
}
