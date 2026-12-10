import { type Auth } from "firebase-admin/auth";
import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  dataOperation,
  mutate,
  parseUser,
  requireEligible,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { createDeviceSessionRepository } from "./device-sessions.js";

export function createAccountRepository(firestore: Firestore, auth: Auth, clock: Clock) {
  const sessions = createDeviceSessionRepository(firestore, auth, clock);
  const { createSession: createVerifiedSession, ...publicSessions } = sessions;

  async function verifiedIdentity(token: string) {
    if (!v.safeParse(v.pipe(v.string(), v.minLength(1), v.maxLength(16_384)), token).success)
      throw new FirebaseRepositoryError("INPUT_INVALID");

    try {
      const identity = await auth.verifyIdToken(token, true);
      validateIds(identity.uid);

      return identity;
    } catch {
      throw new FirebaseRepositoryError("AUTH_INVALID");
    }
  }

  return {
    ...publicSessions,
    async verifyToken(token: string) {
      return (await verifiedIdentity(token)).uid;
    },
    async authenticate(token: string, sessionId: string, secret: string) {
      const identity = await verifiedIdentity(token);
      await sessions.requireSession(identity.uid, sessionId, secret);

      return identity.uid;
    },
    async issueSession(token: string, device: string, requestId: string) {
      const identity = await verifiedIdentity(token);
      const authTimeMilliseconds = identity.auth_time * 1000;

      if (clock() - authTimeMilliseconds > 300_000 || authTimeMilliseconds > clock() + 5000)
        throw new FirebaseRepositoryError("REAUTH_REQUIRED");

      return createVerifiedSession(identity.uid, device, requestId, authTimeMilliseconds);
    },
    async register(userId: string, requestId: string) {
      validateIds(userId);
      const identity = await dataOperation(() => auth.getUser(userId));

      if (identity.disabled) throw new FirebaseRepositoryError("ACCOUNT_RESTRICTED");

      if (!identity.emailVerified && !identity.phoneNumber)
        throw new FirebaseRepositoryError("IDENTITY_UNVERIFIED");

      return mutate(
        firestore,
        clock,
        userId,
        requestId,
        "account.register",
        userId,
        async (transaction) => {
          const reference = firestore.doc(`users/${userId}`);
          const snapshot = await transaction.get(reference);

          if (!snapshot.exists)
            transaction.create(reference, {
              id: userId,
              status: "pending_age",
              age_verified_at_ms: null,
              created_at_ms: validateTime(clock()),
              safety_version: 0,
              session_version: 0,
              cooldown_until_ms: 0,
              active_spark_id: null,
              active_room_id: null,
              active_call_id: null,
              last_spark_peer: null,
            });
          else parseUser(snapshot);

          return { id: userId, outcome: "registered" };
        },
      );
    },
    async completeAgeGate(userId: string, birthDate: string, requestId: string) {
      if (!v.safeParse(v.pipe(v.string(), v.isoDate()), birthDate).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");
      const birth = new Date(`${birthDate}T00:00:00.000Z`);

      if (birth.toISOString().slice(0, 10) !== birthDate)
        throw new FirebaseRepositoryError("INPUT_INVALID");
      const adultDate = new Date(birth);
      adultDate.setUTCFullYear(adultDate.getUTCFullYear() + 18);

      if (adultDate.getTime() > validateTime(clock()))
        throw new FirebaseRepositoryError("AGE_RESTRICTED");

      return mutate(
        firestore,
        clock,
        userId,
        requestId,
        "account.age",
        birthDate,
        async (transaction) => {
          const reference = firestore.doc(`users/${userId}`);
          const user = parseUser(await transaction.get(reference));

          if (user.status !== "pending_age" && user.status !== "active")
            throw new FirebaseRepositoryError("ACCOUNT_RESTRICTED");

          if (user.age_verified_at_ms === null)
            transaction.update(reference, {
              status: "active",
              age_verified_at_ms: validateTime(clock()),
              birth_date: birthDate,
            });

          return { id: userId, outcome: "verified" };
        },
      );
    },
    async requireEligible(userId: string) {
      validateIds(userId);

      return dataOperation(async () => {
        const user = parseUser(await firestore.doc(`users/${userId}`).get());
        requireEligible(user);

        return user;
      });
    },
  };
}
