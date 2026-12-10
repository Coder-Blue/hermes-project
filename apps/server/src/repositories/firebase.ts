import { type App, type AppOptions, cert, getApps, initializeApp } from "firebase-admin/app";
import { type Auth, getAuth } from "firebase-admin/auth";
import { type Database, getDatabase } from "firebase-admin/database";
import { type Firestore, getFirestore } from "firebase-admin/firestore";
import type { ServerEnv } from "../lib/env.js";

export interface FirebaseClients {
  readonly app: App;
  readonly auth: Auth;
  readonly firestore: Firestore;
  readonly database: Database | null;
}

/**
 * Initializes Firebase Admin SDK from environment configuration.
 * Returns null when no projectId, service account, or emulator is configured.
 */
export function createFirebaseClients(env: ServerEnv): FirebaseClients | null {
  const existing = getApps()[0];

  if (existing !== undefined) {
    return {
      app: existing,
      auth: getAuth(existing),
      firestore: getFirestore(existing),
      database:
        env.firebaseDatabaseUrl !== undefined || env.hasEmulator ? getDatabase(existing) : null,
    };
  }

  const hasServiceAccount =
    env.firebaseProjectId !== undefined &&
    env.firebaseClientEmail !== undefined &&
    env.firebasePrivateKey !== undefined;

  if (!hasServiceAccount && !env.hasEmulator && !env.firebaseProjectId) {
    return null;
  }

  const options: AppOptions = {};

  if (hasServiceAccount) {
    options.credential = cert({
      projectId: env.firebaseProjectId,
      clientEmail: env.firebaseClientEmail,
      privateKey: env.firebasePrivateKey,
    });
  }

  if (env.firebaseProjectId !== undefined) {
    options.projectId = env.firebaseProjectId;
  }

  if (env.firebaseDatabaseUrl !== undefined) {
    options.databaseURL = env.firebaseDatabaseUrl;
  }

  const app = initializeApp(options);

  return {
    app,
    auth: getAuth(app),
    firestore: getFirestore(app),
    database: env.firebaseDatabaseUrl !== undefined || env.hasEmulator ? getDatabase(app) : null,
  };
}
