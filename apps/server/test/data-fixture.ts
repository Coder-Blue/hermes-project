import { randomUUID } from "node:crypto";

import { createAccountRepository } from "../src/repositories/accounts.js";
import { createDeviceSessionRepository } from "../src/repositories/device-sessions.js";
import { createFirebaseClients } from "../src/repositories/firebase/clients.js";
import { readFirebaseConfig } from "../src/repositories/firebase/config.js";
import { createRealtimeRepository } from "../src/repositories/realtime-data.js";

export async function createDataFixture() {
  if (readFirebaseConfig(process.env).mode !== "emulator") {
    throw new Error("Data tests require demo emulators");
  }

  const clients = await createFirebaseClients(randomUUID());
  const clock = { milliseconds: Date.UTC(2026, 11, 10, 0, 0, 0) };
  const now = () => clock.milliseconds;
  const accounts = createAccountRepository(clients.firestore, clients.auth, now);
  const userIds = new Set<string>();

  return {
    clients,
    clock,
    now,
    accounts,
    sessions: {
      createSession(userId: string, device: string, requestId: string) {
        return createDeviceSessionRepository(clients.firestore, clients.auth, now).createSession(
          userId,
          device,
          requestId,
          now() + 1,
        );
      },
    },
    async queuePair(first: string, second: string) {
      const realtime = createRealtimeRepository(clients.firestore, clients.database, now);
      const firstRequestId = randomUUID();
      const secondRequestId = randomUUID();
      await realtime.enqueue(first, "spark", firstRequestId);
      await realtime.enqueue(second, "spark", secondRequestId);

      return { firstRequestId, secondRequestId, mode: "spark" } as const;
    },
    async user() {
      const uid = randomUUID();
      await clients.auth.createUser({ uid, email: `${uid}@example.test`, emailVerified: true });
      userIds.add(uid);
      await accounts.register(uid, randomUUID());
      await accounts.completeAgeGate(uid, "2000-01-01", randomUUID());

      return uid;
    },
    async close() {
      await Promise.all(
        [...userIds].map((uid) =>
          clients.firestore.doc(`users/${uid}`).update({ status: "deleted" }),
        ),
      );
      await Promise.all([...userIds].map((uid) => clients.auth.deleteUser(uid)));
      await clients.close();
    },
  };
}
