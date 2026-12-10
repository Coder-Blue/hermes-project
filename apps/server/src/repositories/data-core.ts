import { createHash } from "node:crypto";

import {
  Timestamp,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";
import * as v from "valibot";

import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";

export type Clock = () => number;

export const millisecondsSchema = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(Number.MAX_SAFE_INTEGER),
);

export const requestIdSchema = v.pipe(v.string(), v.uuid());

export const userSchema = v.object({
  id: userIdSchema,
  status: v.picklist(["pending_age", "active", "suspended", "under_review", "deleted"]),
  age_verified_at_ms: v.nullable(millisecondsSchema),
  created_at_ms: millisecondsSchema,
  safety_version: millisecondsSchema,
  session_version: v.optional(millisecondsSchema, 0),
  session_revocation_id: v.optional(v.nullable(userIdSchema), null),
  last_device_revoked_at_ms: v.optional(millisecondsSchema, 0),
  cooldown_until_ms: millisecondsSchema,
  active_spark_id: v.nullable(userIdSchema),
  active_room_id: v.nullable(userIdSchema),
  active_call_id: v.nullable(userIdSchema),
  last_spark_peer: v.nullable(userIdSchema),
});

export type UserRecord = Readonly<v.InferOutput<typeof userSchema>>;

export type MutationValue = Readonly<{ id: string; outcome: string; changed?: boolean }>;

export type MutationReceipt = Readonly<{
  id: string;
  outcome: string;
  changed: boolean;
  replayed: boolean;
}>;

export function validateIds(...ids: readonly string[]) {
  for (const id of ids) {
    if (!v.safeParse(userIdSchema, id).success) throw new FirebaseRepositoryError("INPUT_INVALID");
  }
}

export function validateTime(milliseconds: number) {
  if (!v.safeParse(millisecondsSchema, milliseconds).success)
    throw new FirebaseRepositoryError("INPUT_INVALID");

  return milliseconds;
}

export function keyFor(...parts: readonly string[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function pairId(first: string, second: string) {
  validateIds(first, second);

  if (first === second) throw new FirebaseRepositoryError("INPUT_INVALID");

  return keyFor(...[first, second].toSorted());
}

export async function dataOperation<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof FirebaseRepositoryError) throw error;
    throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
  }
}

export function parseUser(snapshot: DocumentSnapshot) {
  if (!snapshot.exists) throw new FirebaseRepositoryError("NOT_FOUND");
  const parsed = v.safeParse(userSchema, snapshot.data());

  if (!parsed.success || parsed.output.id !== snapshot.id)
    throw new FirebaseRepositoryError("DATA_INVALID");

  return parsed.output;
}

export function requireEligible(user: UserRecord) {
  if (user.status === "pending_age" || user.age_verified_at_ms === null)
    throw new FirebaseRepositoryError("AGE_GATE_REQUIRED");

  if (user.status !== "active") throw new FirebaseRepositoryError("ACCOUNT_RESTRICTED");
}

export async function activeUsers(
  transaction: Transaction,
  firestore: Firestore,
  ids: readonly string[],
  nowMilliseconds: number,
) {
  validateTime(nowMilliseconds);
  validateIds(...ids);
  const snapshots = await transaction.getAll(...ids.map((id) => firestore.doc(`users/${id}`)));

  return snapshots.map((snapshot) => {
    const user = parseUser(snapshot);
    requireEligible(user);

    return user;
  });
}

export async function noBlock(
  transaction: Transaction,
  firestore: Firestore,
  first: string,
  second: string,
) {
  pairId(first, second);

  const blocks = await transaction.getAll(
    firestore.doc(`blocks/${keyFor(first, second)}`),
    firestore.doc(`blocks/${keyFor(second, first)}`),
  );

  if (blocks.some((block) => block.exists)) throw new FirebaseRepositoryError("BLOCKED");
}

const operationSchema = v.object({
  kind: v.string(),
  fingerprint: v.string(),
  id: userIdSchema,
  outcome: v.string(),
});

export function mutate(
  firestore: Firestore,
  clock: Clock,
  actorId: string,
  requestId: string,
  kind: string,
  payload: string,
  action: (transaction: Transaction) => Promise<MutationValue>,
): Promise<MutationReceipt> {
  validateIds(actorId);

  if (!v.safeParse(requestIdSchema, requestId).success)
    throw new FirebaseRepositoryError("INPUT_INVALID");
  const reference = firestore.doc(`operations/${keyFor(actorId, requestId)}`);
  const fingerprint = keyFor(payload);

  return dataOperation(() =>
    firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference);

      if (snapshot.exists) {
        const existing = v.safeParse(operationSchema, snapshot.data());

        if (!existing.success) throw new FirebaseRepositoryError("DATA_INVALID");

        if (existing.output.kind !== kind || existing.output.fingerprint !== fingerprint)
          throw new FirebaseRepositoryError("IDEMPOTENCY_CONFLICT");

        return {
          id: existing.output.id,
          outcome: existing.output.outcome,
          changed: false,
          replayed: true,
        };
      }

      const result = await action(transaction);
      transaction.create(reference, {
        ...result,
        kind,
        fingerprint,
        actor_id: actorId,
        expires_at: Timestamp.fromMillis(validateTime(clock()) + 7 * 86_400_000),
      });

      return { ...result, changed: result.changed ?? true, replayed: false };
    }),
  );
}
