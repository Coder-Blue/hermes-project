export type UserStatus = "pending_age" | "active" | "suspended";

export interface UserRecord {
  readonly id: string;
  readonly authProvider: string;
  readonly ageVerifiedAt: string | null;
  readonly status: UserStatus;
  readonly createdAt: string;
}

export type Gender = "male" | "female" | "non_binary" | "prefer_not_to_say";

export type SmokingPreference = "non_smoker" | "occasional" | "smoker" | "prefer_not_to_say";

export type MatchableField = "interests" | "gender" | "languages" | "smoking_preference";

export interface DatePreferences {
  readonly preferredGenders: readonly Gender[];
  readonly minAge: number;
  readonly maxAge: number;
  readonly preferredLanguages: readonly string[];
  readonly allowSmoker: boolean;
}

export interface UserProfile {
  readonly userId: string;
  readonly displayName: string;
  readonly bio: string;
  readonly avatarKey: string | null;
  readonly languages: readonly string[];
  readonly interests: readonly string[];
  readonly gender: Gender;
  readonly smokingPreference: SmokingPreference;
  readonly dateModeEnabled: boolean;
  readonly matchableFields: readonly MatchableField[];
  readonly datePreferences: DatePreferences;
  readonly updatedAt: string;
}

/**
 * Creates a default profile for a newly verified user.
 */
export function createDefaultProfile(
  userId: string,
  displayName: string,
  nowIso: string,
): UserProfile {
  return {
    userId,
    displayName,
    bio: "",
    avatarKey: null,
    languages: ["vi"],
    interests: [],
    gender: "prefer_not_to_say",
    smokingPreference: "prefer_not_to_say",
    dateModeEnabled: false,
    matchableFields: [],
    datePreferences: {
      preferredGenders: [],
      minAge: 18,
      maxAge: 99,
      preferredLanguages: ["vi"],
      allowSmoker: true,
    },
    updatedAt: nowIso,
  };
}
