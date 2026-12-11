import type { DocumentSnapshot } from "firebase-admin/firestore";
import * as v from "valibot";
import type { UserProfile } from "../../domain/profile.js";
import { appError } from "../../lib/app-error.js";
import { FirestoreProfileDocumentSchema } from "../../schemas/firestore.schema.js";
import { PatchProfileBodySchema } from "../../schemas/profile.schema.js";

function hasValidProfileFields(profile: UserProfile): boolean {
  const { userId: _id, createdAt: _created, updatedAt: _updated, ...fields } = profile;

  return v.safeParse(PatchProfileBodySchema, fields).success;
}

export function encodeProfile(profile: UserProfile) {
  const parsed = v.safeParse(FirestoreProfileDocumentSchema, {
    bio: profile.bio,
    avatar_url: profile.avatarUrl,
    gender: profile.gender,
    languages: profile.languages,
    interests: profile.interests,
    smoking: profile.smoking,
    date_mode: {
      enabled: profile.dateMode.enabled,
      matchable_fields: profile.dateMode.matchableFields,
      preferences: {
        age_range: profile.dateMode.preferences.ageRange,
        genders: profile.dateMode.preferences.genders,
        languages: profile.dateMode.preferences.languages,
        interests: profile.dateMode.preferences.interests,
        smoking: profile.dateMode.preferences.smoking,
      },
    },
    created_at: profile.createdAt,
    updated_at: profile.updatedAt,
  });

  if (!parsed.success || !hasValidProfileFields(profile)) {
    throw appError(400, "INVALID_PROFILE_DATA", "Dữ liệu hồ sơ không hợp lệ.");
  }

  return parsed.output;
}

export function decodeProfile(
  snapshot: Pick<DocumentSnapshot, "exists" | "id" | "data">,
): UserProfile | null {
  if (!snapshot.exists) {
    return null;
  }

  const parsed = v.safeParse(FirestoreProfileDocumentSchema, snapshot.data());

  if (!parsed.success) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu hồ sơ.");
  }

  const value = parsed.output;

  const profile: UserProfile = {
    userId: snapshot.id,
    bio: value.bio,
    avatarUrl: value.avatar_url,
    gender: value.gender,
    languages: value.languages,
    interests: value.interests,
    smoking: value.smoking,
    dateMode: {
      enabled: value.date_mode.enabled,
      matchableFields: value.date_mode.matchable_fields,
      preferences: {
        ageRange: value.date_mode.preferences.age_range,
        genders: value.date_mode.preferences.genders,
        languages: value.date_mode.preferences.languages,
        interests: value.date_mode.preferences.interests,
        smoking: value.date_mode.preferences.smoking,
      },
    },
    createdAt: value.created_at,
    updatedAt: value.updated_at,
  };

  if (!hasValidProfileFields(profile)) {
    throw appError(503, "INVALID_STORED_DATA", "Không thể đọc dữ liệu hồ sơ.");
  }

  return profile;
}
