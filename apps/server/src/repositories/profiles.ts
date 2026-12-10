import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import { FirebaseRepositoryError } from "./firebase/errors.js";

export const userIdSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(128),
  v.check((value) =>
    [...value].every((character) => {
      const characterCode = character.charCodeAt(0);

      return character !== "/" && characterCode > 31 && characterCode !== 127;
    }),
  ),
  v.check((value) => value !== "." && value !== ".." && !/^__.*__$/.test(value)),
);

const shortTextSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(40));

export const profileInputSchema = v.strictObject({
  display_name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80)),
  bio: v.pipe(v.string(), v.trim(), v.maxLength(500)),
  languages: v.pipe(v.array(shortTextSchema), v.minLength(1), v.maxLength(10)),
  interests: v.pipe(v.array(shortTextSchema), v.maxLength(20)),
});

const timestampSchema = v.pipe(
  v.instance(Timestamp),
  v.transform((value) => value.toMillis()),
);

export const profileRecordSchema = v.object({
  ...profileInputSchema.entries,
  user_id: userIdSchema,
  created_at: timestampSchema,
  updated_at: timestampSchema,
});

export type ProfileInput = Readonly<v.InferInput<typeof profileInputSchema>>;

export type Profile = Readonly<v.InferOutput<typeof profileRecordSchema>>;

function profileReference(firestore: Firestore, userId: string) {
  const result = v.safeParse(userIdSchema, userId);

  if (!result.success) {
    throw new FirebaseRepositoryError("PROFILE_INPUT_INVALID");
  }

  return firestore.collection("profiles").doc(result.output);
}

export function createProfileRepository(firestore: Firestore) {
  return {
    async get(userId: string): Promise<Profile | null> {
      const reference = profileReference(firestore, userId);

      const snapshot = await reference.get().catch(() => {
        throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
      });

      if (!snapshot.exists) {
        return null;
      }

      const result = v.safeParse(profileRecordSchema, snapshot.data());

      if (!result.success || result.output.user_id !== userId) {
        throw new FirebaseRepositoryError("PROFILE_DATA_INVALID");
      }

      return result.output;
    },

    async save(userId: string, input: ProfileInput): Promise<void> {
      const reference = profileReference(firestore, userId);
      const result = v.safeParse(profileInputSchema, input);

      if (!result.success) {
        throw new FirebaseRepositoryError("PROFILE_INPUT_INVALID");
      }

      try {
        await firestore.runTransaction(async (transaction) => {
          const snapshot = await transaction.get(reference);
          const updatedAt = FieldValue.serverTimestamp();

          if (snapshot.exists) {
            const existing = v.safeParse(profileRecordSchema, snapshot.data());

            if (!existing.success || existing.output.user_id !== userId) {
              throw new FirebaseRepositoryError("PROFILE_DATA_INVALID");
            }

            transaction.update(reference, { ...result.output, updated_at: updatedAt });

            return;
          }

          transaction.create(reference, {
            ...result.output,
            user_id: userId,
            created_at: updatedAt,
            updated_at: updatedAt,
          });
        });
      } catch (error) {
        if (error instanceof FirebaseRepositoryError) {
          throw error;
        }

        throw new FirebaseRepositoryError("FIREBASE_UNAVAILABLE");
      }
    },
  };
}
