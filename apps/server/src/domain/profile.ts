import { MINIMUM_USER_AGE } from "./user.js";

export const MAXIMUM_PROFILE_AGE = 100;

export const GENDERS = ["woman", "man", "non_binary", "other"] as const;

export type Gender = (typeof GENDERS)[number];

export const SMOKING_HABITS = ["non_smoker", "occasional", "smoker"] as const;

export type SmokingHabit = (typeof SMOKING_HABITS)[number];

export const SMOKING_PREFERENCES = ["any", "non_smoker", "occasional", "smoker"] as const;

export type SmokingPreference = (typeof SMOKING_PREFERENCES)[number];

export const DATE_MATCHABLE_FIELDS = [
  "interests",
  "gender",
  "languages",
  "ageRange",
  "smoking",
] as const;

export type DateMatchableField = (typeof DATE_MATCHABLE_FIELDS)[number];

export type AgeRange = {
  min: number;
  max: number;
};

export type DatePreferences = {
  ageRange: AgeRange | null;
  genders: Gender[];
  languages: string[];
  interests: string[];
  smoking: SmokingPreference | null;
};

export type DateModeSettings = {
  enabled: boolean;
  matchableFields: DateMatchableField[];
  preferences: DatePreferences;
};

export type UserProfile = {
  userId: string;
  bio: string | null;
  avatarUrl: string | null;
  gender: Gender | null;
  languages: string[];
  interests: string[];
  smoking: SmokingHabit | null;
  dateMode: DateModeSettings;
  createdAt: string;
  updatedAt: string;
};

export type DatePreferencesPatch = {
  ageRange?: AgeRange | null | undefined;
  genders?: Gender[] | undefined;
  languages?: string[] | undefined;
  interests?: string[] | undefined;
  smoking?: SmokingPreference | null | undefined;
};

export type DateModePatch = {
  enabled?: boolean | undefined;
  matchableFields?: DateMatchableField[] | undefined;
  preferences?: DatePreferencesPatch | undefined;
};

export type ProfilePatch = {
  bio?: string | null | undefined;
  avatarUrl?: string | null | undefined;
  gender?: Gender | null | undefined;
  languages?: string[] | undefined;
  interests?: string[] | undefined;
  smoking?: SmokingHabit | null | undefined;
  dateMode?: DateModePatch | undefined;
};

export function createDefaultProfile(userId: string, nowIso: string): UserProfile {
  return {
    userId,
    bio: null,
    avatarUrl: null,
    gender: null,
    languages: [],
    interests: [],
    smoking: null,
    dateMode: {
      enabled: false,
      matchableFields: [],
      preferences: {
        ageRange: null,
        genders: [],
        languages: [],
        interests: [],
        smoking: null,
      },
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function isValidAgeRange(range: AgeRange): boolean {
  return (
    Number.isInteger(range.min) &&
    Number.isInteger(range.max) &&
    range.min >= MINIMUM_USER_AGE &&
    range.max <= MAXIMUM_PROFILE_AGE &&
    range.min <= range.max
  );
}

export function normalizeStringList(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of values) {
    const trimmed = raw.trim();

    if (trimmed.length === 0) {
      continue;
    }

    const key = trimmed.toLowerCase();

    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  return result;
}

function normalizeOptionalText(
  value: string | null | undefined,
  fallback: string | null,
): string | null {
  if (value === undefined) {
    return fallback;
  }

  if (value === null) {
    return null;
  }

  const trimmed = value.trim();

  return trimmed.length === 0 ? null : trimmed;
}

function uniqueValues<T extends string>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

export function applyProfilePatch(
  existing: UserProfile,
  patch: ProfilePatch,
  nowIso: string,
): UserProfile {
  const prefPatch = patch.dateMode?.preferences;
  const existingPref = existing.dateMode.preferences;

  const nextAgeRange =
    prefPatch?.ageRange === undefined
      ? existingPref.ageRange === null
        ? null
        : { ...existingPref.ageRange }
      : prefPatch.ageRange === null
        ? null
        : { ...prefPatch.ageRange };

  return {
    userId: existing.userId,
    bio: normalizeOptionalText(patch.bio, existing.bio),
    avatarUrl: normalizeOptionalText(patch.avatarUrl, existing.avatarUrl),
    gender: patch.gender !== undefined ? patch.gender : existing.gender,
    languages:
      patch.languages !== undefined
        ? normalizeStringList(patch.languages)
        : [...existing.languages],
    interests:
      patch.interests !== undefined
        ? normalizeStringList(patch.interests)
        : [...existing.interests],
    smoking: patch.smoking !== undefined ? patch.smoking : existing.smoking,
    dateMode: {
      enabled:
        patch.dateMode?.enabled !== undefined ? patch.dateMode.enabled : existing.dateMode.enabled,
      matchableFields:
        patch.dateMode?.matchableFields !== undefined
          ? uniqueValues(patch.dateMode.matchableFields)
          : [...existing.dateMode.matchableFields],
      preferences: {
        ageRange: nextAgeRange,
        genders:
          prefPatch?.genders !== undefined
            ? uniqueValues(prefPatch.genders)
            : [...existingPref.genders],
        languages:
          prefPatch?.languages !== undefined
            ? normalizeStringList(prefPatch.languages)
            : [...existingPref.languages],
        interests:
          prefPatch?.interests !== undefined
            ? normalizeStringList(prefPatch.interests)
            : [...existingPref.interests],
        smoking: prefPatch?.smoking !== undefined ? prefPatch.smoking : existingPref.smoking,
      },
    },
    createdAt: existing.createdAt,
    updatedAt: nowIso,
  };
}
