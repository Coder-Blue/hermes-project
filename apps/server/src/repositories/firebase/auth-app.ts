import { randomUUID } from "node:crypto";
import {
  type App,
  type AppOptions,
  applicationDefault,
  cert,
  initializeApp,
} from "firebase-admin/app";
import * as v from "valibot";
import { appError } from "../../lib/app-error.js";
import { validateFirebaseEnv } from "../../lib/firebase-env.js";
import type { EnvSource } from "../../lib/env.js";
import { FirebaseCredentialEnvSchema } from "../../schemas/firebase-auth.schema.js";

export type FirebaseAuthEnvSource = EnvSource & {
  FIREBASE_CLIENT_EMAIL?: string | undefined;
  FIREBASE_PRIVATE_KEY?: string | undefined;
};

export function createFirebaseAuthApp(source: FirebaseAuthEnvSource): App {
  try {
    const nodeEnv = source.NODE_ENV ?? "production";
    const allowDevAuth = source.ALLOW_DEV_AUTH === "true";

    if (allowDevAuth && nodeEnv === "production") {
      throw new Error("ALLOW_DEV_AUTH is not permitted when NODE_ENV is production");
    }

    validateFirebaseEnv(source, nodeEnv, allowDevAuth);

    const projectId = source.FIREBASE_PROJECT_ID ?? source.GCLOUD_PROJECT;

    if (projectId === undefined) {
      throw new Error("Firebase project is required");
    }

    const emulatorHost = source.FIREBASE_AUTH_EMULATOR_HOST;

    if (emulatorHost !== undefined) {
      // The Admin SDK reads this process variable rather than our injected source.
      if (
        emulatorHost !== process.env.FIREBASE_AUTH_EMULATOR_HOST ||
        source.FIREBASE_CLIENT_EMAIL !== undefined ||
        source.FIREBASE_PRIVATE_KEY !== undefined
      ) {
        throw new Error("Firebase emulator environment must match the SDK environment");
      }

      return initializeApp(
        {
          projectId,
          databaseURL: resolveDatabaseUrl(source, projectId),
        },
        randomUUID(),
      );
    }

    if (
      source.FIREBASE_MODE !== "production" ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST !== undefined
    ) {
      throw new Error("Firebase production mode cannot use the SDK emulator environment");
    }

    const parsed = v.safeParse(FirebaseCredentialEnvSchema, source);

    if (!parsed.success) {
      throw new Error("Invalid Firebase credential configuration");
    }

    const { FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: privateKey } = parsed.output;

    if ((clientEmail === undefined) !== (privateKey === undefined)) {
      throw new Error("Both Firebase credential values are required together");
    }

    const credential =
      clientEmail !== undefined && privateKey !== undefined
        ? cert({ projectId, clientEmail, privateKey: privateKey.replaceAll("\\n", "\n") })
        : applicationDefault();

    const options: AppOptions = { projectId, credential };

    if (source.FIREBASE_DATABASE_URL !== undefined) {
      options.databaseURL = source.FIREBASE_DATABASE_URL;
    }

    return initializeApp(options, randomUUID());
  } catch {
    throw appError(503, "AUTH_NOT_CONFIGURED", "Không thể khởi tạo dịch vụ xác thực Firebase.");
  }
}

function resolveDatabaseUrl(source: FirebaseAuthEnvSource, projectId: string): string {
  if (source.FIREBASE_DATABASE_URL !== undefined) {
    return source.FIREBASE_DATABASE_URL;
  }

  const emulatorHost = source.FIREBASE_DATABASE_EMULATOR_HOST ?? "127.0.0.1:9000";

  return `http://${emulatorHost}?ns=${projectId}`;
}
