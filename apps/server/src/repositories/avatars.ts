import { createHash } from "node:crypto";

import { type Firestore } from "firebase-admin/firestore";
import { type Storage } from "firebase-admin/storage";
import sharp from "sharp";
import * as v from "valibot";

import {
  activeUsers,
  dataOperation,
  keyFor,
  mutate,
  requestIdSchema,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { visiblePeer } from "./profile-visibility.js";

type AvatarBucket = ReturnType<Storage["bucket"]>;

async function sanitizeImage(bytes: Buffer, contentType: string) {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > 2_097_152)
    throw new FirebaseRepositoryError("UPLOAD_INVALID");
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;

  if (!((contentType === "image/png" && png) || (contentType === "image/jpeg" && jpeg)))
    throw new FirebaseRepositoryError("UPLOAD_INVALID");

  try {
    return await sharp(bytes, { limitInputPixels: 16_777_216, failOn: "warning" })
      .rotate()
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
  } catch {
    throw new FirebaseRepositoryError("UPLOAD_INVALID");
  }
}

export function createAvatarRepository(
  firestore: Firestore,
  bucket: AvatarBucket | undefined,
  clock: Clock,
) {
  return {
    async upload(actorId: string, bytes: Buffer, contentType: string, requestId: string) {
      validateIds(actorId);

      if (!bucket) throw new FirebaseRepositoryError("STORAGE_NOT_CONFIGURED");

      if (!v.safeParse(requestIdSchema, requestId).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");
      await dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
        }),
      );
      const sanitized = await sanitizeImage(bytes, contentType);
      const fingerprint = createHash("sha256").update(bytes).update(contentType).digest("hex");
      const id = keyFor(actorId, requestId);
      const objectKey = `avatars/${keyFor(actorId)}/${id}.png`;
      const file = bucket.file(objectKey);
      await dataOperation(async () => {
        try {
          await file.save(sanitized, {
            resumable: false,
            preconditionOpts: { ifGenerationMatch: 0 },
            metadata: {
              contentType: "image/png",
              cacheControl: "private, max-age=300",
              metadata: { fingerprint },
            },
          });
        } catch (error) {
          if (!v.safeParse(v.object({ code: v.literal(412) }), error).success) throw error;
          const [metadata] = await file.getMetadata();

          if (
            !v.safeParse(
              v.object({ metadata: v.object({ fingerprint: v.literal(fingerprint) }) }),
              metadata,
            ).success
          )
            throw new FirebaseRepositoryError("IDEMPOTENCY_CONFLICT");
        }
      });

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "avatar.upload",
        fingerprint,
        async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const reference = firestore.doc(`profiles/${actorId}`);
          const profile = await transaction.get(reference);

          if (!profile.exists || profile.get("user_id") !== actorId)
            throw new FirebaseRepositoryError("NOT_FOUND");
          transaction.update(reference, { avatar_key: objectKey });

          return { id, outcome: "uploaded" };
        },
      );
    },
    async read(viewerId: string, ownerId: string) {
      if (!bucket) throw new FirebaseRepositoryError("STORAGE_NOT_CONFIGURED");

      return dataOperation(async () => {
        const objectKey = await firestore.runTransaction(async (transaction) => {
          await visiblePeer(transaction, firestore, viewerId, ownerId, validateTime(clock()));
          const snapshot = await transaction.get(firestore.doc(`profiles/${ownerId}`));

          const parsed = v.safeParse(
            v.pipe(
              v.string(),
              v.regex(new RegExp(`^avatars/${keyFor(ownerId)}/[a-f0-9]{64}\\.png$`)),
            ),
            snapshot.get("avatar_key"),
          );

          if (!parsed.success) throw new FirebaseRepositoryError("NOT_FOUND");

          return parsed.output;
        });

        const [bytes] = await bucket.file(objectKey).download();

        return { bytes, contentType: "image/png" };
      });
    },
    async remove(actorId: string, requestId: string) {
      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "avatar.remove",
        actorId,
        async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const reference = firestore.doc(`profiles/${actorId}`);
          const profile = await transaction.get(reference);

          if (!profile.exists) throw new FirebaseRepositoryError("NOT_FOUND");
          transaction.update(reference, { avatar_key: null });

          return {
            id: actorId,
            outcome: "removed",
            changed: profile.get("avatar_key") !== null && profile.get("avatar_key") !== undefined,
          };
        },
      );
    },
  };
}
