import type { Firestore } from "firebase-admin/firestore";
import type { ProfileRepository } from "../profile-repository.js";
import { readBatch, validateUserId, withFirestoreBoundary } from "./firestore-boundary.js";
import { decodeProfile, encodeProfile } from "./profile-document.js";

export function createFirestoreProfileRepository(db: Firestore): ProfileRepository {
  return {
    async findByUserId(userId) {
      const profiles = await readBatch(db, "profiles", [userId], decodeProfile);

      return profiles[0] ?? null;
    },
    findByUserIds(userIds) {
      return readBatch(db, "profiles", userIds, decodeProfile);
    },
    async save(profile): Promise<void> {
      const reference = db.collection("profiles").doc(validateUserId(profile.userId));
      const encoded = encodeProfile(profile);
      await withFirestoreBoundary(async () => {
        await reference.set(encoded);
      });
    },
  };
}
