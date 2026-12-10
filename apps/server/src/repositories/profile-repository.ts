import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import type { UserProfile } from "../domain/user.js";

const GenderSchema = v.picklist(["male", "female", "non_binary", "prefer_not_to_say"]);

const SmokingSchema = v.picklist(["non_smoker", "occasional", "smoker", "prefer_not_to_say"]);

const MatchableFieldSchema = v.picklist(["interests", "gender", "languages", "smoking_preference"]);

const FirestoreProfileSchema = v.object({
  user_id: v.string(),
  display_name: v.string(),
  bio: v.string(),
  avatar_key: v.nullable(v.string()),
  languages: v.array(v.string()),
  interests: v.array(v.string()),
  gender: GenderSchema,
  smoking_preference: SmokingSchema,
  date_mode_enabled: v.boolean(),
  matchable_fields: v.array(MatchableFieldSchema),
  date_preferences: v.object({
    preferred_genders: v.array(GenderSchema),
    min_age: v.number(),
    max_age: v.number(),
    preferred_languages: v.array(v.string()),
    allow_smoker: v.boolean(),
  }),
  updated_at: v.string(),
});

export interface ProfileRepository {
  findByUserId(userId: string): Promise<UserProfile | null>;
  save(profile: UserProfile): Promise<void>;
}

/**
 * Firestore-backed repository for the `profiles` collection.
 */
export function createFirestoreProfileRepository(firestore: Firestore): ProfileRepository {
  const collection = firestore.collection("profiles");

  return {
    async findByUserId(userId: string): Promise<UserProfile | null> {
      const snapshot = await collection.doc(userId).get();

      if (!snapshot.exists) {
        return null;
      }

      const parsed = v.parse(FirestoreProfileSchema, snapshot.data());

      return {
        userId: parsed.user_id,
        displayName: parsed.display_name,
        bio: parsed.bio,
        avatarKey: parsed.avatar_key,
        languages: parsed.languages,
        interests: parsed.interests,
        gender: parsed.gender,
        smokingPreference: parsed.smoking_preference,
        dateModeEnabled: parsed.date_mode_enabled,
        matchableFields: parsed.matchable_fields,
        datePreferences: {
          preferredGenders: parsed.date_preferences.preferred_genders,
          minAge: parsed.date_preferences.min_age,
          maxAge: parsed.date_preferences.max_age,
          preferredLanguages: parsed.date_preferences.preferred_languages,
          allowSmoker: parsed.date_preferences.allow_smoker,
        },
        updatedAt: parsed.updated_at,
      };
    },

    async save(profile: UserProfile): Promise<void> {
      await collection.doc(profile.userId).set(
        {
          user_id: profile.userId,
          display_name: profile.displayName,
          bio: profile.bio,
          avatar_key: profile.avatarKey,
          languages: [...profile.languages],
          interests: [...profile.interests],
          gender: profile.gender,
          smoking_preference: profile.smokingPreference,
          date_mode_enabled: profile.dateModeEnabled,
          matchable_fields: [...profile.matchableFields],
          date_preferences: {
            preferred_genders: [...profile.datePreferences.preferredGenders],
            min_age: profile.datePreferences.minAge,
            max_age: profile.datePreferences.maxAge,
            preferred_languages: [...profile.datePreferences.preferredLanguages],
            allow_smoker: profile.datePreferences.allowSmoker,
          },
          updated_at: profile.updatedAt,
        },
        { merge: true },
      );
    },
  };
}

/**
 * In-memory profile repository for unit and route tests.
 */
export function createInMemoryProfileRepository(
  initialProfiles: readonly UserProfile[] = [],
): ProfileRepository {
  const store = new Map<string, UserProfile>();

  for (const profile of initialProfiles) {
    store.set(profile.userId, profile);
  }

  return {
    async findByUserId(userId: string): Promise<UserProfile | null> {
      return store.get(userId) ?? null;
    },

    async save(profile: UserProfile): Promise<void> {
      store.set(profile.userId, profile);
    },
  };
}
