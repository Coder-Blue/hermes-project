import type { Clock } from "../domain/age-gate.js";
import type {
  DatePreferences,
  Gender,
  MatchableField,
  SmokingPreference,
  UserProfile,
} from "../domain/user.js";
import { HttpError } from "../middleware/error.js";
import type { ProfileRepository } from "../repositories/profile-repository.js";
import type { UserRepository } from "../repositories/user-repository.js";

export interface DatePreferencesPatch {
  readonly preferredGenders?: readonly Gender[] | undefined;
  readonly minAge?: number | undefined;
  readonly maxAge?: number | undefined;
  readonly preferredLanguages?: readonly string[] | undefined;
  readonly allowSmoker?: boolean | undefined;
}

export interface ProfilePatch {
  readonly displayName?: string | undefined;
  readonly bio?: string | undefined;
  readonly languages?: readonly string[] | undefined;
  readonly interests?: readonly string[] | undefined;
  readonly gender?: Gender | undefined;
  readonly smokingPreference?: SmokingPreference | undefined;
  readonly dateModeEnabled?: boolean | undefined;
  readonly matchableFields?: readonly MatchableField[] | undefined;
  readonly datePreferences?: DatePreferencesPatch | undefined;
}

export interface ProfileService {
  getOwnProfile(userId: string): Promise<UserProfile>;
  updateOwnProfile(userId: string, patch: ProfilePatch): Promise<UserProfile>;
}

async function requireActiveUser(users: UserRepository, userId: string): Promise<void> {
  const user = await users.findById(userId);

  if (user === null || user.ageVerifiedAt === null) {
    throw new HttpError(
      403,
      "AGE_VERIFICATION_REQUIRED",
      "Vui lòng xác minh độ tuổi trước khi truy cập hồ sơ.",
    );
  }

  if (user.status === "suspended") {
    throw new HttpError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
  }
}

/**
 * Service handling profile reads and updates, including Date mode settings.
 */
export function createProfileService(
  users: UserRepository,
  profiles: ProfileRepository,
  clock: Clock,
): ProfileService {
  return {
    async getOwnProfile(userId: string): Promise<UserProfile> {
      await requireActiveUser(users, userId);

      const profile = await profiles.findByUserId(userId);

      if (profile === null) {
        throw new HttpError(404, "PROFILE_NOT_FOUND", "Không tìm thấy hồ sơ người dùng.");
      }

      return profile;
    },

    async updateOwnProfile(userId: string, patch: ProfilePatch): Promise<UserProfile> {
      await requireActiveUser(users, userId);

      const existing = await profiles.findByUserId(userId);

      if (existing === null) {
        throw new HttpError(404, "PROFILE_NOT_FOUND", "Không tìm thấy hồ sơ người dùng.");
      }

      const nextDatePreferences: DatePreferences = {
        preferredGenders:
          patch.datePreferences?.preferredGenders ?? existing.datePreferences.preferredGenders,
        minAge: patch.datePreferences?.minAge ?? existing.datePreferences.minAge,
        maxAge: patch.datePreferences?.maxAge ?? existing.datePreferences.maxAge,
        preferredLanguages:
          patch.datePreferences?.preferredLanguages ?? existing.datePreferences.preferredLanguages,
        allowSmoker: patch.datePreferences?.allowSmoker ?? existing.datePreferences.allowSmoker,
      };

      if (nextDatePreferences.minAge > nextDatePreferences.maxAge) {
        throw new HttpError(
          400,
          "INVALID_AGE_RANGE",
          "Tuổi tối thiểu không được lớn hơn tuổi tối đa.",
        );
      }

      const updated: UserProfile = {
        userId: existing.userId,
        displayName: patch.displayName ?? existing.displayName,
        bio: patch.bio ?? existing.bio,
        avatarKey: existing.avatarKey,
        languages: patch.languages ?? existing.languages,
        interests: patch.interests ?? existing.interests,
        gender: patch.gender ?? existing.gender,
        smokingPreference: patch.smokingPreference ?? existing.smokingPreference,
        dateModeEnabled: patch.dateModeEnabled ?? existing.dateModeEnabled,
        matchableFields: patch.matchableFields ?? existing.matchableFields,
        datePreferences: nextDatePreferences,
        updatedAt: clock.nowIso(),
      };

      await profiles.save(updated);

      return updated;
    },
  };
}
