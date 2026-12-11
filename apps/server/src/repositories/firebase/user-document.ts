import type { DocumentSnapshot } from "firebase-admin/firestore";
import * as v from "valibot";
import type { UserRecord } from "../../domain/user.js";
import { appError } from "../../lib/app-error.js";
import { FirestoreUserDocumentSchema } from "../../schemas/firestore.schema.js";

export function encodeUser(user: UserRecord) {
  const parsed = v.safeParse(FirestoreUserDocumentSchema, {
    email: user.email,
    phone_number: user.phoneNumber,
    sign_in_provider: user.signInProvider,
    display_name: user.displayName,
    birth_date: user.birthDate,
    is_suspended: user.isSuspended,
    created_at: user.createdAt,
    updated_at: user.updatedAt,
  });

  if (!parsed.success) {
    throw appError(400, "INVALID_USER_DATA", "Dữ liệu người dùng không hợp lệ.");
  }

  return parsed.output;
}

export function decodeUser(
  snapshot: Pick<DocumentSnapshot, "exists" | "id" | "data">,
): UserRecord | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreUserDocumentSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu người dùng.");
  }

  const value = parsed.output;

  return {
    id: snapshot.id,
    email: value.email,
    phoneNumber: value.phone_number,
    signInProvider: value.sign_in_provider,
    displayName: value.display_name,
    birthDate: value.birth_date,
    isSuspended: value.is_suspended,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
  };
}
