import { type Firestore, type Transaction } from "firebase-admin/firestore";

import {
  activeUsers,
  dataOperation,
  noBlock,
  pairId,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { friendshipSchema, roomSchema, sparkSchema } from "./data-models.js";
import { readDocument } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { profileRecordSchema } from "./profiles.js";

export async function visiblePeer(
  transaction: Transaction,
  firestore: Firestore,
  viewerId: string,
  ownerId: string,
  nowMilliseconds: number,
) {
  validateIds(viewerId, ownerId);

  const users = await activeUsers(
    transaction,
    firestore,
    viewerId === ownerId ? [viewerId] : [viewerId, ownerId],
    nowMilliseconds,
  );

  if (viewerId === ownerId) return;
  await noBlock(transaction, firestore, viewerId, ownerId);

  const friendship = await transaction.get(
    firestore.doc(`friendships/${pairId(viewerId, ownerId)}`),
  );

  if (friendship.exists && readDocument(friendshipSchema, friendship).active) return;
  const [viewer, owner] = users;

  if (viewer?.active_spark_id && viewer.active_spark_id === owner?.active_spark_id) {
    const spark = readDocument(
      sparkSchema,
      await transaction.get(firestore.doc(`spark_sessions/${viewer.active_spark_id}`)),
    );

    if (
      spark.state === "active" &&
      spark.expires_at_ms > nowMilliseconds &&
      spark.users.includes(viewerId) &&
      spark.users.includes(ownerId)
    )
      return;
  }

  if (viewer?.active_room_id && viewer.active_room_id === owner?.active_room_id) {
    const room = readDocument(
      roomSchema,
      await transaction.get(firestore.doc(`rooms/${viewer.active_room_id}`)),
    );

    if (room.state !== "ended" && room.members.includes(viewerId) && room.members.includes(ownerId))
      return;
  }

  throw new FirebaseRepositoryError("FORBIDDEN");
}

export function createProfileVisibilityRepository(firestore: Firestore, clock: Clock) {
  return {
    async read(viewerId: string, ownerId: string) {
      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await visiblePeer(transaction, firestore, viewerId, ownerId, validateTime(clock()));
          const snapshot = await transaction.get(firestore.doc(`profiles/${ownerId}`));

          if (!snapshot.exists) return null;
          const profile = readDocument(profileRecordSchema, snapshot);

          if (profile.user_id !== ownerId) throw new FirebaseRepositoryError("DATA_INVALID");

          return profile;
        }),
      );
    },
  };
}
