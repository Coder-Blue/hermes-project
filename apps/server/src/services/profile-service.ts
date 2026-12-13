import type { AuthPrincipal } from "../domain/auth.js";
import { type ProfilePatch, isValidAgeRange } from "../domain/profile.js";
import { resolveEligibleUser } from "./eligibility.js";
import type {
  ProfileFailureReason,
  ProfileResult,
  ProfileService,
  ProfileServiceDependencies,
} from "../types/services.js";

export type { ProfileFailureReason, ProfileResult, ProfileService, ProfileServiceDependencies };

export function createProfileService(deps: ProfileServiceDependencies): ProfileService {
  return {
    async getProfile(principal: AuthPrincipal): Promise<ProfileResult> {
      const failure = await resolveEligibleUser(deps.users, principal.uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const existing = await deps.profiles.findByUserId(principal.uid);

      if (existing !== null) {
        return { ok: true, profile: existing };
      }

      const profile = await deps.profiles.applyPatch(principal.uid, {}, deps.clock().toISOString());

      return { ok: true, profile };
    },

    async updateProfile(principal: AuthPrincipal, patch: ProfilePatch): Promise<ProfileResult> {
      const failure = await resolveEligibleUser(deps.users, principal.uid);

      if (failure !== null) {
        return { ok: false, reason: failure };
      }

      const nextAgeRange = patch.dateMode?.preferences?.ageRange;

      if (nextAgeRange !== undefined && nextAgeRange !== null && !isValidAgeRange(nextAgeRange)) {
        return { ok: false, reason: "INVALID_AGE_RANGE" };
      }

      const updated = await deps.profiles.applyPatch(
        principal.uid,
        patch,
        deps.clock().toISOString(),
      );

      return { ok: true, profile: updated };
    },
  };
}
