import { type Firestore, type Transaction } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  activeUsers,
  dataOperation,
  millisecondsSchema,
  parseUser,
  requestIdSchema,
  validateIds,
  validateTime,
  type Clock,
  type UserRecord,
} from "./data-core.js";
import { dateSettingsSchema } from "./date-settings.js";
import { readDocument } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";
import { expireConnections } from "./expiration.js";

export const queueIntentSchema = v.object({
  user_id: userIdSchema,
  request_id: requestIdSchema,
  mode: v.picklist(["spark", "date"]),
  safety_version: millisecondsSchema,
  generation: millisecondsSchema,
  entered_at_ms: millisecondsSchema,
  expires_at_ms: millisecondsSchema,
  state: v.picklist(["queued", "cancelled", "matched"]),
});

export const queueMirrorSchema = v.omit(queueIntentSchema, ["state"]);

const claimSchema = v.strictObject({
  firstRequestId: requestIdSchema,
  secondRequestId: requestIdSchema,
  mode: v.picklist(["spark", "date"]),
});

export type MatchClaim = Readonly<v.InferInput<typeof claimSchema>>;

export async function claimQueue(
  transaction: Transaction,
  firestore: Firestore,
  users: readonly UserRecord[],
  claim: MatchClaim,
  nowMilliseconds: number,
) {
  if (!v.safeParse(claimSchema, claim).success || users.length !== 2)
    throw new FirebaseRepositoryError("INPUT_INVALID");

  const snapshots = await transaction.getAll(
    ...users.map((user) => firestore.doc(`queue_intents/${user.id}`)),
  );

  const expectedIds = [claim.firstRequestId, claim.secondRequestId];

  const intents = snapshots.map((snapshot, index) => {
    const intent = readDocument(queueIntentSchema, snapshot);

    if (
      intent.state !== "queued" ||
      intent.request_id !== expectedIds[index] ||
      intent.mode !== claim.mode ||
      intent.expires_at_ms <= nowMilliseconds ||
      intent.safety_version !== users[index]?.safety_version
    )
      throw new FirebaseRepositoryError("INVALID_STATE");

    return intent;
  });

  if (claim.mode === "date") {
    const settings = await transaction.getAll(
      ...users.map((user) => firestore.doc(`date_settings/${user.id}`)),
    );

    for (const document of settings) {
      const parsed = v.safeParse(dateSettingsSchema, document.data());

      if (!parsed.success || !parsed.output.enabled) throw new FirebaseRepositoryError("FORBIDDEN");
    }
  }

  return () => {
    for (const intent of intents)
      transaction.update(firestore.doc(`queue_intents/${intent.user_id}`), { state: "matched" });
  };
}

export async function enqueueIntent(
  firestore: Firestore,
  clock: Clock,
  actorId: string,
  mode: "spark" | "date",
  requestId: string,
) {
  validateIds(actorId);

  if (
    !v.safeParse(requestIdSchema, requestId).success ||
    !v.safeParse(v.picklist(["spark", "date"]), mode).success
  )
    throw new FirebaseRepositoryError("INPUT_INVALID");

  await expireConnections(firestore, clock, actorId);

  return dataOperation(() =>
    firestore.runTransaction(async (transaction) => {
      const now = validateTime(clock());
      const [user] = await activeUsers(transaction, firestore, [actorId], now);

      if (!user) throw new FirebaseRepositoryError("NOT_FOUND");

      if (user.cooldown_until_ms > now) throw new FirebaseRepositoryError("COOLDOWN");

      if (user.active_spark_id || user.active_room_id || user.active_call_id)
        throw new FirebaseRepositoryError("USER_BUSY");
      const reference = firestore.doc(`queue_intents/${actorId}`);
      const snapshot = await transaction.get(reference);

      if (mode === "date") {
        const settings = readDocument(
          dateSettingsSchema,
          await transaction.get(firestore.doc(`date_settings/${actorId}`)),
        );

        if (!settings.enabled) throw new FirebaseRepositoryError("FORBIDDEN");
      }

      let generation = 1;

      if (snapshot.exists) {
        const previous = readDocument(queueIntentSchema, snapshot);
        generation = previous.generation + 1;

        if (previous.request_id === requestId) {
          if (previous.mode !== mode) throw new FirebaseRepositoryError("IDEMPOTENCY_CONFLICT");

          if (
            previous.state !== "queued" ||
            previous.expires_at_ms <= now ||
            previous.safety_version !== user.safety_version
          )
            throw new FirebaseRepositoryError("INVALID_STATE");

          return previous;
        }

        if (
          previous.state === "queued" &&
          previous.expires_at_ms > now &&
          previous.safety_version === user.safety_version
        )
          throw new FirebaseRepositoryError("USER_BUSY");
      }

      const intent = {
        user_id: actorId,
        request_id: requestId,
        mode,
        safety_version: user.safety_version,
        generation,
        entered_at_ms: now,
        expires_at_ms: now + 30_000,
        state: "queued",
      } as const;

      transaction.set(reference, intent);

      return intent;
    }),
  );
}

export async function cancelIntent(firestore: Firestore, actorId: string, requestId: string) {
  validateIds(actorId);

  if (!v.safeParse(requestIdSchema, requestId).success)
    throw new FirebaseRepositoryError("INPUT_INVALID");

  return firestore.runTransaction(async (transaction) => {
    const user = parseUser(await transaction.get(firestore.doc(`users/${actorId}`)));
    const reference = firestore.doc(`queue_intents/${actorId}`);
    const snapshot = await transaction.get(reference);

    if (!snapshot.exists) return { outcome: "missing", matchedSparkId: null };
    const current = readDocument(queueIntentSchema, snapshot);

    if (current.request_id !== requestId) return { outcome: "stale", matchedSparkId: null };

    if (current.state === "matched")
      return { outcome: "matched", matchedSparkId: user.active_spark_id };

    if (current.state === "queued") transaction.update(reference, { state: "cancelled" });

    return { outcome: "cancelled", matchedSparkId: null };
  });
}
