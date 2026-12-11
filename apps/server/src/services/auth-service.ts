import type { AuthPrincipal } from "../domain/auth.js";
import {
  MINIMUM_USER_AGE,
  type PublicUser,
  calculateAgeYears,
  createUserFromPrincipal,
  toPublicUser,
} from "../domain/user.js";
import type { Clock } from "../lib/clock.js";
import type { UserRepository } from "../repositories/user-repository.js";

export type AuthFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "DATE_OF_BIRTH_IMMUTABLE"
  | "INVALID_BIRTH_DATE"
  | "UNDERAGE";

export type AuthSessionResult =
  | {
      ok: true;
      user: PublicUser;
      needsAgeVerification: boolean;
    }
  | {
      ok: false;
      reason: AuthFailureReason;
    };

export type VerifyAgeInput = {
  birthDate: string;
  displayName: string;
};

export type AuthService = {
  getSession(principal: AuthPrincipal): Promise<AuthSessionResult>;
  verifyAge(principal: AuthPrincipal, input: VerifyAgeInput): Promise<AuthSessionResult>;
};

export type AuthServiceDeps = {
  users: UserRepository;
  clock: Clock;
};

export function createAuthService(deps: AuthServiceDeps): AuthService {
  return {
    async getSession(principal: AuthPrincipal): Promise<AuthSessionResult> {
      const existing = await deps.users.findById(principal.uid);

      if (existing?.isSuspended) {
        return { ok: false, reason: "ACCOUNT_SUSPENDED" };
      }

      if (existing === null) {
        const created = createUserFromPrincipal(principal, deps.clock().toISOString());
        const saved = await deps.users.save(created);

        if (!saved.ok) {
          const current = await deps.users.findById(principal.uid);

          if (current === null) {
            throw new Error("User disappeared after a birth date conflict.");
          }

          if (current.isSuspended) {
            return { ok: false, reason: "ACCOUNT_SUSPENDED" };
          }

          return {
            ok: true,
            user: toPublicUser(current),
            needsAgeVerification: current.birthDate === null,
          };
        }

        return {
          ok: true,
          user: toPublicUser(created),
          needsAgeVerification: true,
        };
      }

      return {
        ok: true,
        user: toPublicUser(existing),
        needsAgeVerification: existing.birthDate === null,
      };
    },

    async verifyAge(principal: AuthPrincipal, input: VerifyAgeInput): Promise<AuthSessionResult> {
      const now = deps.clock();
      const nowIso = now.toISOString();
      const existing = await deps.users.findById(principal.uid);

      if (existing?.isSuspended) {
        return { ok: false, reason: "ACCOUNT_SUSPENDED" };
      }

      if (existing !== null && existing.birthDate !== null) {
        if (existing.birthDate !== input.birthDate) {
          return { ok: false, reason: "DATE_OF_BIRTH_IMMUTABLE" };
        }

        const refreshed =
          existing.displayName === input.displayName
            ? existing
            : { ...existing, displayName: input.displayName, updatedAt: nowIso };

        if (refreshed !== existing) {
          const saved = await deps.users.save(refreshed);

          if (!saved.ok) {
            return { ok: false, reason: "DATE_OF_BIRTH_IMMUTABLE" };
          }
        }

        return {
          ok: true,
          user: toPublicUser(refreshed),
          needsAgeVerification: false,
        };
      }

      const ageYears = calculateAgeYears(input.birthDate, now);

      if (ageYears === null) {
        return { ok: false, reason: "INVALID_BIRTH_DATE" };
      }

      if (ageYears < MINIMUM_USER_AGE) {
        return { ok: false, reason: "UNDERAGE" };
      }

      const base = existing ?? createUserFromPrincipal(principal, nowIso);

      const verified = {
        ...base,
        displayName: input.displayName,
        birthDate: input.birthDate,
        updatedAt: nowIso,
      };

      const saved = await deps.users.save(verified);

      if (!saved.ok) {
        return { ok: false, reason: "DATE_OF_BIRTH_IMMUTABLE" };
      }

      return {
        ok: true,
        user: toPublicUser(verified),
        needsAgeVerification: false,
      };
    },
  };
}
