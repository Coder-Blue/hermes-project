import {
  type Clock,
  MINIMUM_USER_AGE,
  isAtLeastAge,
  parseIsoCalendarDate,
} from "../domain/age-gate.js";
import { type UserProfile, type UserRecord, createDefaultProfile } from "../domain/user.js";
import { HttpError } from "../middleware/error.js";
import type { AuthPrincipal } from "../middleware/auth.js";
import type { ProfileRepository } from "../repositories/profile-repository.js";
import type { UserRepository } from "../repositories/user-repository.js";

export interface SessionSummary {
  readonly user: UserRecord;
  readonly needsAgeVerification: boolean;
}

export interface VerifyAgeResult {
  readonly user: UserRecord;
  readonly profile: UserProfile;
}

export interface AuthService {
  getSession(principal: AuthPrincipal): Promise<SessionSummary>;
  verifyAge(
    principal: AuthPrincipal,
    dateOfBirth: string,
    displayName?: string,
  ): Promise<VerifyAgeResult>;
}

/**
 * Service handling session bootstrap and 18+ age verification.
 */
export function createAuthService(
  users: UserRepository,
  profiles: ProfileRepository,
  clock: Clock,
): AuthService {
  return {
    async getSession(principal: AuthPrincipal): Promise<SessionSummary> {
      const existing = await users.findById(principal.uid);

      if (existing !== null) {
        if (existing.status === "suspended") {
          throw new HttpError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
        }

        return {
          user: existing,
          needsAgeVerification: existing.ageVerifiedAt === null,
        };
      }

      const created: UserRecord = {
        id: principal.uid,
        authProvider: principal.signInProvider,
        ageVerifiedAt: null,
        status: "pending_age",
        createdAt: clock.nowIso(),
      };

      await users.save(created);

      return {
        user: created,
        needsAgeVerification: true,
      };
    },

    async verifyAge(
      principal: AuthPrincipal,
      dateOfBirth: string,
      displayName?: string,
    ): Promise<VerifyAgeResult> {
      const parsedDate = parseIsoCalendarDate(dateOfBirth);

      if (parsedDate === null) {
        throw new HttpError(
          400,
          "INVALID_DATE_OF_BIRTH",
          "Ngày sinh không hợp lệ. Định dạng đúng là YYYY-MM-DD.",
        );
      }

      const today = clock.todayUtc();

      if (!isAtLeastAge(parsedDate, today, MINIMUM_USER_AGE)) {
        throw new HttpError(
          403,
          "AGE_GATE_FAILED",
          "Bạn phải đủ 18 tuổi trở lên để sử dụng Hermes.",
        );
      }

      const nowIso = clock.nowIso();
      const existingUser = await users.findById(principal.uid);

      if (existingUser !== null && existingUser.status === "suspended") {
        throw new HttpError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
      }

      const updatedUser: UserRecord = {
        id: principal.uid,
        authProvider: existingUser?.authProvider ?? principal.signInProvider,
        ageVerifiedAt: existingUser?.ageVerifiedAt ?? nowIso,
        status: "active",
        createdAt: existingUser?.createdAt ?? nowIso,
      };

      await users.save(updatedUser);

      const existingProfile = await profiles.findByUserId(principal.uid);

      if (existingProfile !== null) {
        return {
          user: updatedUser,
          profile: existingProfile,
        };
      }

      const fallbackName =
        displayName !== undefined && displayName.trim().length > 0
          ? displayName.trim()
          : "Người dùng Hermes";

      const newProfile = createDefaultProfile(principal.uid, fallbackName, nowIso);

      await profiles.save(newProfile);

      return {
        user: updatedUser,
        profile: newProfile,
      };
    },
  };
}
