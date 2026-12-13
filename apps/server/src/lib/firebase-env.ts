import * as v from "valibot";
import type { FirebaseEnvSource } from "../types/runtime.js";
import {
  FirebaseEmulatorEnvSchema,
  FirebaseModeSchema,
  FirebaseProductionEnvSchema,
} from "../schemas/firebase-env.schema.js";

export type { FirebaseEnvSource };

export type FirebaseMode = "disabled" | "emulator" | "production";

export function validateFirebaseEnv(
  source: FirebaseEnvSource,
  nodeEnv: string,
  allowDevAuth: boolean,
): FirebaseMode {
  const hasEmulatorHost = [
    source.FIREBASE_AUTH_EMULATOR_HOST,
    source.FIRESTORE_EMULATOR_HOST,
    source.FIREBASE_DATABASE_EMULATOR_HOST,
  ].some((host) => host !== undefined);

  const mode = v.parse(
    FirebaseModeSchema,
    source.FIREBASE_MODE ?? (hasEmulatorHost ? "emulator" : "disabled"),
  );

  if (hasEmulatorHost && mode !== "emulator") {
    throw new Error("Emulator hosts require FIREBASE_MODE=emulator");
  }

  if (mode === "disabled") {
    return mode;
  }

  if (mode === "production") {
    if (allowDevAuth) {
      throw new Error("Development authentication is not permitted with production Firebase");
    }

    v.parse(FirebaseProductionEnvSchema, source);

    return mode;
  }

  if (nodeEnv === "production") {
    throw new Error("Firebase emulators are not permitted when NODE_ENV is production");
  }

  const projectId = source.FIREBASE_PROJECT_ID ?? source.GCLOUD_PROJECT;

  if (source.GCLOUD_PROJECT !== undefined && source.GCLOUD_PROJECT !== projectId) {
    throw new Error("Firebase emulator project ids must match");
  }

  v.parse(FirebaseEmulatorEnvSchema, { ...source, GCLOUD_PROJECT: projectId });

  return mode;
}
