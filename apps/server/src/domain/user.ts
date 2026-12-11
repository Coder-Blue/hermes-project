import type { AuthPrincipal } from "./auth.js";
import type { PublicUser, UserRecord } from "../types/domain.js";

export type { PublicUser, UserRecord };

export const MINIMUM_USER_AGE = 18;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function createUserFromPrincipal(principal: AuthPrincipal, nowIso: string): UserRecord {
  return {
    id: principal.uid,
    email: principal.email,
    phoneNumber: principal.phoneNumber,
    signInProvider: principal.signInProvider,
    displayName: null,
    birthDate: null,
    isSuspended: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    phoneNumber: user.phoneNumber,
    signInProvider: user.signInProvider,
    displayName: user.displayName,
    isAgeVerified: user.birthDate !== null,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function isValidCalendarDate(isoDate: string): boolean {
  const match = ISO_DATE_PATTERN.exec(isoDate);

  if (match === null) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function calculateAgeYears(birthDate: string, now: Date): number | null {
  if (!isValidCalendarDate(birthDate)) {
    return null;
  }

  const [yearPart, monthPart, dayPart] = birthDate.split("-");
  const birthYear = Number(yearPart);
  const birthMonth = Number(monthPart);
  const birthDay = Number(dayPart);

  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const currentDay = now.getUTCDate();

  const isFutureDate =
    birthYear > currentYear ||
    (birthYear === currentYear &&
      (birthMonth > currentMonth || (birthMonth === currentMonth && birthDay > currentDay)));

  if (isFutureDate) {
    return null;
  }

  const hasHadBirthdayThisYear =
    currentMonth > birthMonth || (currentMonth === birthMonth && currentDay >= birthDay);

  return currentYear - birthYear - (hasHadBirthdayThisYear ? 0 : 1);
}
