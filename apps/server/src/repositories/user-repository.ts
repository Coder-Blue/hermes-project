import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import type { UserRecord } from "../domain/user.js";

const FirestoreUserSchema = v.object({
  id: v.string(),
  auth_provider: v.string(),
  age_verified_at: v.nullable(v.string()),
  status: v.picklist(["pending_age", "active", "suspended"]),
  created_at: v.string(),
});

export interface UserRepository {
  findById(userId: string): Promise<UserRecord | null>;
  save(user: UserRecord): Promise<void>;
}

/**
 * Firestore-backed repository for the `users` collection.
 */
export function createFirestoreUserRepository(firestore: Firestore): UserRepository {
  const collection = firestore.collection("users");

  return {
    async findById(userId: string): Promise<UserRecord | null> {
      const snapshot = await collection.doc(userId).get();

      if (!snapshot.exists) {
        return null;
      }

      const parsed = v.parse(FirestoreUserSchema, snapshot.data());

      return {
        id: parsed.id,
        authProvider: parsed.auth_provider,
        ageVerifiedAt: parsed.age_verified_at,
        status: parsed.status,
        createdAt: parsed.created_at,
      };
    },

    async save(user: UserRecord): Promise<void> {
      await collection.doc(user.id).set(
        {
          id: user.id,
          auth_provider: user.authProvider,
          age_verified_at: user.ageVerifiedAt,
          status: user.status,
          created_at: user.createdAt,
        },
        { merge: true },
      );
    },
  };
}

/**
 * In-memory user repository for unit and route tests.
 */
export function createInMemoryUserRepository(
  initialUsers: readonly UserRecord[] = [],
): UserRepository {
  const store = new Map<string, UserRecord>();

  for (const user of initialUsers) {
    store.set(user.id, user);
  }

  return {
    async findById(userId: string): Promise<UserRecord | null> {
      return store.get(userId) ?? null;
    },

    async save(user: UserRecord): Promise<void> {
      store.set(user.id, user);
    },
  };
}
