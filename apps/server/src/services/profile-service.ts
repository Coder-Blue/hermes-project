import type { AuthPrincipal } from "../domain/auth.js";
import {
  type ProfilePatch,
  type UserProfile,
  applyProfilePatch,
  createDefaultProfile,
  isValidAgeRange,
} from "../domain/profile.js";
import type { Clock } from "../lib/clock.js";
import type { ProfileRepository } from "../repositories/profile-repository.js";
import type { UserRepository } from "../repositories/user-repository.js";

export type ProfileFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "INVALID_AGE_RANGE";

export type ProfileResult =
  | { ok: true; profile: UserProfile }
  | { ok: false; reason: ProfileFailureReason };

export type ProfileServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  clock: Clock;
};

export type ProfileService = {
  getProfile(principal: AuthPrincipal): Promise<ProfileResult>;
  updateProfile(principal: AuthPrincipal, patch: ProfilePatch): Promise<ProfileResult>;
};

export function createProfileService(deps: ProfileServiceDependencies): ProfileService {
  async function resolveEligibleUser(uid: string): Promise<ProfileFailureReason | null> {
    const user = await deps.users.findById(uid);

    if (user?.isSuspended) {
      return "ACCOUNT_SUSPENDED";
    }

    if (user === null || user.birthDate === null) {
      return "AGE_VERIFICATION_REQUIRED";
    }

    return null;
  }

  return {
    async getProfile(principal: AuthPrincipal): Promise<ProfileResult> {
      const failure = await resolveEligibleUser(principal.uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.profiles.findByUserId(principal.uid);

      if (existing !== null) {
        return { ok: true, profile: existing };
      }

      const profile = createDefaultProfile(principal.uid, deps.clock().toISOString());

      await deps.profiles.save(profile);

      return { ok: true, profile };
    },

    async updateProfile(principal: AuthPrincipal, patch: ProfilePatch): Promise<ProfileResult> {
      const failure = await resolveEligibleUser(principal.uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const nextAgeRange = patch.dateMode?.preferences?.ageRange;

      if (nextAgeRange !== undefined && nextAgeRange !== null && !isValidAgeRange(nextAgeRange)) {
        return { ok: false, reason: "INVALID_AGE_RANGE" };
      }

      const nowIso = deps.clock().toISOString();

      const base =
        (await deps.profiles.findByUserId(principal.uid)) ??
        createDefaultProfile(principal.uid, nowIso);

      const updated = applyProfilePatch(base, patch, nowIso);

      await deps.profiles.save(updated);

      return { ok: true, profile: updated };
    },
  };
}
