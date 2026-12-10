import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { type Auth } from "firebase-admin/auth";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  activeUsers,
  dataOperation,
  keyFor,
  millisecondsSchema,
  mutate,
  parseUser,
  requireEligible,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { readDocument } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";

const sessionSchema = v.object({
  id: userIdSchema,
  user_id: userIdSchema,
  device: v.string(),
  created_at_ms: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
  revoked_at_ms: v.nullable(millisecondsSchema),
  session_version: millisecondsSchema,
});

const secretSchema = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/));
const storedSessionSchema = v.object({ ...sessionSchema.entries, secret_hash: secretSchema });

const revocationSchema = v.object({
  user_id: userIdSchema,
  state: v.picklist(["pending", "processing", "completed"]),
});

export function createDeviceSessionRepository(
  firestore: Firestore,
  auth: Pick<Auth, "revokeRefreshTokens" | "getUser">,
  clock: Clock,
) {
  const repository = {
    async createSession(
      userId: string,
      device: string,
      requestId: string,
      verifiedAuthTimeMilliseconds: number,
    ) {
      const parsed = v.safeParse(
        v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120)),
        device,
      );

      if (!parsed.success) throw new FirebaseRepositoryError("INPUT_INVALID");
      validateTime(verifiedAuthTimeMilliseconds);
      const secret = randomBytes(32).toString("hex");

      const result = await mutate(
        firestore,
        clock,
        userId,
        requestId,
        "session.create",
        parsed.output,
        async (transaction) => {
          const [user] = await activeUsers(transaction, firestore, [userId], validateTime(clock()));

          if (!user) throw new FirebaseRepositoryError("NOT_FOUND");

          if (user.session_revocation_id) throw new FirebaseRepositoryError("INVALID_STATE");

          if (verifiedAuthTimeMilliseconds <= user.last_device_revoked_at_ms)
            throw new FirebaseRepositoryError("REAUTH_REQUIRED");

          const active = await transaction.get(
            firestore
              .collection("sessions")
              .where("user_id", "==", userId)
              .where("session_version", "==", user.session_version)
              .where("revoked_at_ms", "==", null)
              .where("expires_at_ms", ">", clock())
              .limit(20),
          );

          if (active.size >= 20) throw new FirebaseRepositoryError("USER_BUSY");
          const id = keyFor(userId, requestId);
          transaction.create(firestore.doc(`sessions/${id}`), {
            id,
            user_id: userId,
            device: parsed.output,
            created_at_ms: clock(),
            expires_at_ms: clock() + 30 * 86_400_000,
            revoked_at_ms: null,
            session_version: user.session_version,
            secret_hash: createHash("sha256").update(secret).digest("hex"),
          });

          return { id, outcome: "created" };
        },
      );

      return { ...result, secret: result.replayed ? null : secret };
    },
    async listSessions(userId: string) {
      validateIds(userId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          const [user] = await activeUsers(transaction, firestore, [userId], validateTime(clock()));

          if (!user) throw new FirebaseRepositoryError("NOT_FOUND");

          const query = firestore
            .collection("sessions")
            .where("user_id", "==", userId)
            .where("session_version", "==", user.session_version)
            .where("revoked_at_ms", "==", null)
            .where("expires_at_ms", ">", clock())
            .limit(20);

          return (await transaction.get(query)).docs.map((document) =>
            readDocument(sessionSchema, document),
          );
        }),
      );
    },
    async requireSession(userId: string, sessionId: string, secret: string | null) {
      validateIds(userId, sessionId);

      if (!v.safeParse(secretSchema, secret).success || secret === null)
        throw new FirebaseRepositoryError("SESSION_REVOKED");

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          const user = parseUser(await transaction.get(firestore.doc(`users/${userId}`)));
          requireEligible(user);

          const session = readDocument(
            storedSessionSchema,
            await transaction.get(firestore.doc(`sessions/${sessionId}`)),
          );

          if (session.user_id !== userId) throw new FirebaseRepositoryError("FORBIDDEN");

          if (
            session.revoked_at_ms !== null ||
            session.expires_at_ms <= clock() ||
            session.session_version !== user.session_version
          )
            throw new FirebaseRepositoryError("SESSION_REVOKED");

          if (
            !timingSafeEqual(
              createHash("sha256").update(secret).digest(),
              Buffer.from(session.secret_hash, "hex"),
            )
          )
            throw new FirebaseRepositoryError("SESSION_REVOKED");

          return v.parse(sessionSchema, session);
        }),
      );
    },
    async revokeSession(userId: string, sessionId: string, requestId: string) {
      validateIds(sessionId);

      return mutate(
        firestore,
        clock,
        userId,
        requestId,
        "session.revoke",
        sessionId,
        async (transaction) => {
          const reference = firestore.doc(`sessions/${sessionId}`);
          const session = readDocument(sessionSchema, await transaction.get(reference));
          const userReference = firestore.doc(`users/${userId}`);
          const user = parseUser(await transaction.get(userReference));

          if (session.user_id !== userId) throw new FirebaseRepositoryError("FORBIDDEN");
          transaction.update(reference, {
            revoked_at_ms: session.revoked_at_ms ?? validateTime(clock()),
          });

          if (session.revoked_at_ms === null)
            transaction.update(userReference, {
              last_device_revoked_at_ms: Math.max(user.last_device_revoked_at_ms, clock()),
            });

          return { id: sessionId, outcome: "revoked", changed: session.revoked_at_ms === null };
        },
      );
    },
    async recoverSessionRevocation(
      moderatorId: string,
      userId: string,
      originalRequestId: string,
      recoveryRequestId: string,
    ) {
      validateIds(moderatorId, userId);
      const moderator = await dataOperation(() => auth.getUser(moderatorId));

      if (
        moderator.disabled ||
        !v.safeParse(v.object({ moderator: v.literal(true) }), moderator.customClaims).success
      )
        throw new FirebaseRepositoryError("FORBIDDEN");
      const effectId = keyFor(userId, originalRequestId);
      await mutate(
        firestore,
        clock,
        moderatorId,
        recoveryRequestId,
        "session.recover",
        effectId,
        async (transaction) => {
          const user = parseUser(await transaction.get(firestore.doc(`users/${userId}`)));
          const effectReference = firestore.doc(`revocation_effects/${effectId}`);
          const effect = readDocument(revocationSchema, await transaction.get(effectReference));
          const operationReference = firestore.doc(`operations/${effectId}`);
          const operation = await transaction.get(operationReference);

          if (
            effect.user_id !== userId ||
            (effect.state !== "completed" && user.session_revocation_id !== effectId)
          )
            throw new FirebaseRepositoryError("INVALID_STATE");

          if (effect.state !== "completed")
            transaction.update(effectReference, { state: "pending" });

          if (!operation.exists)
            transaction.create(operationReference, {
              kind: "session.revokeAll",
              fingerprint: keyFor(userId),
              id: effectId,
              outcome: "revoked",
              actor_id: userId,
              expires_at: Timestamp.fromMillis(clock() + 7 * 86_400_000),
            });

          return { id: effectId, outcome: "recovered", changed: effect.state !== "completed" };
        },
      );

      return repository.revokeAllSessions(userId, originalRequestId);
    },
    async revokeAllSessions(userId: string, requestId: string) {
      const result = await mutate(
        firestore,
        clock,
        userId,
        requestId,
        "session.revokeAll",
        userId,
        async (transaction) => {
          const reference = firestore.doc(`users/${userId}`);
          const user = parseUser(await transaction.get(reference));

          if (user.session_revocation_id) throw new FirebaseRepositoryError("INVALID_STATE");
          const id = keyFor(userId, requestId);
          transaction.update(reference, {
            session_version: user.session_version + 1,
            session_revocation_id: id,
            last_device_revoked_at_ms: Math.max(user.last_device_revoked_at_ms, clock()),
          });
          transaction.create(firestore.doc(`revocation_effects/${id}`), {
            user_id: userId,
            state: "pending",
          });

          return { id, outcome: "revoked" };
        },
      );

      return dataOperation(async () => {
        const effectReference = firestore.doc(`revocation_effects/${result.id}`);

        const claimed = await firestore.runTransaction(async (transaction) => {
          const effect = readDocument(revocationSchema, await transaction.get(effectReference));

          if (effect.state === "completed") return false;

          if (effect.state === "processing") throw new FirebaseRepositoryError("INVALID_STATE");
          transaction.update(effectReference, { state: "processing" });

          return true;
        });

        if (!claimed) return result;

        try {
          await auth.revokeRefreshTokens(userId);
        } catch {
          await effectReference.update({ state: "pending" });
          throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
        }

        await firestore.runTransaction(async (transaction) => {
          const reference = firestore.doc(`users/${userId}`);
          const user = parseUser(await transaction.get(reference));
          transaction.update(effectReference, { state: "completed" });

          if (user.session_revocation_id === result.id)
            transaction.update(reference, { session_revocation_id: null });
        });

        return result;
      });
    },
  };

  return repository;
}
