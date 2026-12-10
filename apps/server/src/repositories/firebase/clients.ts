import {
  applicationDefault,
  deleteApp,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getAppCheck } from "firebase-admin/app-check";
import { getDatabase } from "firebase-admin/database";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

import { readFirebaseConfig } from "./config.js";
import { FirebaseRepositoryError } from "./errors.js";

export type FirebaseClients = Readonly<{
  firestore: ReturnType<typeof getFirestore>;
  auth: ReturnType<typeof getAuth>;
  appCheck: ReturnType<typeof getAppCheck>;
  database: ReturnType<typeof getDatabase>;
  avatarBucket: ReturnType<ReturnType<typeof getStorage>["bucket"]> | undefined;
  close: () => Promise<void>;
}>;

export async function createFirebaseClients(appName = "hermes-server"): Promise<FirebaseClients> {
  const config = readFirebaseConfig(process.env);
  const options = { projectId: config.projectId, databaseURL: config.databaseUrl };

  if (getApps().some((existing) => existing.name === appName)) {
    throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
  }

  let ownedApp: App | undefined;

  try {
    const app = initializeApp(
      config.mode === "production" ? { ...options, credential: applicationDefault() } : options,
      appName,
    );

    ownedApp = app;
    const firestore = getFirestore(app);
    const auth = getAuth(app);
    const appCheck = getAppCheck(app);
    const database = getDatabase(app);

    const avatarBucket = config.storageBucket
      ? getStorage(app).bucket(config.storageBucket)
      : undefined;

    return {
      firestore,
      auth,
      appCheck,
      database,
      avatarBucket,
      async close() {
        try {
          await firestore.terminate();
        } finally {
          await deleteApp(app);
        }
      },
    };
  } catch {
    if (ownedApp) {
      await deleteApp(ownedApp).catch(() => {
        throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
      });
    }

    throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
  }
}
