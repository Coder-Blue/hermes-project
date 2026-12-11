import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import { appError, isAppError } from "../../lib/app-error.js";
import { FirestoreUserIdSchema } from "../../schemas/firestore.schema.js";
import type { FirestoreDocumentSnapshotLike } from "../../types/firebase.js";

export type { FirestoreDocumentSnapshotLike };

export function validateUserId(id: string): string {
  const parsed = v.safeParse(FirestoreUserIdSchema, id);

  if (!parsed.success) {
    throw appError(400, "INVALID_USER_ID", "Mã người dùng không hợp lệ.");
  }

  return parsed.output;
}

export async function withFirestoreBoundary<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }

    throw appError(
      503,
      "PERSISTENCE_UNAVAILABLE",
      "Dịch vụ lưu trữ tạm thời không khả dụng. Vui lòng thử lại.",
    );
  }
}

export async function readBatch<T>(
  db: Firestore,
  collection: "users" | "profiles",
  ids: readonly string[],
  decode: (snapshot: FirestoreDocumentSnapshotLike) => T | null,
): Promise<T[]> {
  const uniqueIds = [...new Set(ids.map(validateUserId))];

  if (uniqueIds.length === 0) {
    return [];
  }

  const references = uniqueIds.map((id) => db.collection(collection).doc(id));

  return withFirestoreBoundary(async () => {
    const snapshots = await db.getAll(...references);
    const found = new Map<string, T>();

    for (const snapshot of snapshots) {
      const value = decode(snapshot);

      if (value !== null) {
        found.set(snapshot.id, value);
      }
    }

    return uniqueIds.flatMap((id) => {
      const value = found.get(id);

      return value === undefined ? [] : [value];
    });
  });
}
