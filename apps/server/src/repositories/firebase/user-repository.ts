import type { Firestore } from "firebase-admin/firestore";
import type { UserRepository, UserSaveResult } from "../user-repository.js";
import { readBatch, validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import { decodeUser, encodeUser } from "./user-document.js";

export function createFirestoreUserRepository(db: Firestore): UserRepository {
  return {
    async findById(id) {
      const users = await readBatch(db, "users", [id], decodeUser);

      return users[0] ?? null;
    },
    findByIds(ids) {
      return readBatch(db, "users", ids, decodeUser);
    },
    async save(user): Promise<UserSaveResult> {
      const reference = db.collection("users").doc(validateUserId(user.id));
      const encoded = encodeUser(user);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<UserSaveResult> => {
          const existing = decodeUser(await transaction.get(reference));

          if (existing?.birthDate != null && existing.birthDate !== encoded.birth_date) {
            return { ok: false, reason: "BIRTH_DATE_IMMUTABLE" };
          }

          transaction.set(reference, encoded);

          return { ok: true };
        }),
      );
    },
  };
}
