import type { UserProfile } from "../domain/profile.js";

export type ProfileRepository = {
  findByUserId(userId: string): Promise<UserProfile | null>;
  findByUserIds(userIds: readonly string[]): Promise<UserProfile[]>;
  save(profile: UserProfile): Promise<void>;
};

function cloneProfile(profile: UserProfile): UserProfile {
  return {
    ...profile,
    languages: [...profile.languages],
    interests: [...profile.interests],
    dateMode: {
      enabled: profile.dateMode.enabled,
      matchableFields: [...profile.dateMode.matchableFields],
      preferences: {
        ageRange:
          profile.dateMode.preferences.ageRange === null
            ? null
            : { ...profile.dateMode.preferences.ageRange },
        genders: [...profile.dateMode.preferences.genders],
        languages: [...profile.dateMode.preferences.languages],
        interests: [...profile.dateMode.preferences.interests],
        smoking: profile.dateMode.preferences.smoking,
      },
    },
  };
}

export function createInMemoryProfileRepository(
  initialProfiles: readonly UserProfile[] = [],
): ProfileRepository {
  const store = new Map<string, UserProfile>(
    initialProfiles.map((profile) => [profile.userId, cloneProfile(profile)]),
  );

  return {
    async findByUserId(userId: string): Promise<UserProfile | null> {
      const found = store.get(userId);

      return found === undefined ? null : cloneProfile(found);
    },

    async findByUserIds(userIds: readonly string[]): Promise<UserProfile[]> {
      const uniqueIds = [...new Set(userIds)];

      return uniqueIds.flatMap((userId) => {
        const found = store.get(userId);

        return found === undefined ? [] : [cloneProfile(found)];
      });
    },

    async save(profile: UserProfile): Promise<void> {
      store.set(profile.userId, cloneProfile(profile));
    },
  };
}
