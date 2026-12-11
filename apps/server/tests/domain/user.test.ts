import { describe, expect, it } from "vitest";
import {
  MINIMUM_USER_AGE,
  type UserRecord,
  calculateAgeYears,
  isValidCalendarDate,
  toPublicUser,
} from "../../src/domain/user.js";

describe("user age calculation", () => {
  const cases = [
    {
      label: "returns 18 on the exact 18th birthday",
      birthDate: "2008-12-10",
      now: "2026-12-10T00:00:00.000Z",
      expected: MINIMUM_USER_AGE,
    },
    {
      label: "returns 17 one day before the 18th birthday",
      birthDate: "2008-12-11",
      now: "2026-12-10T23:59:59.000Z",
      expected: 17,
    },
    {
      label: "returns 17 on Feb 28 for a leap-day birthday",
      birthDate: "2008-02-29",
      now: "2026-02-28T12:00:00.000Z",
      expected: 17,
    },
    {
      label: "returns 18 on Mar 1 for a leap-day birthday in a non-leap year",
      birthDate: "2008-02-29",
      now: "2026-03-01T00:00:00.000Z",
      expected: MINIMUM_USER_AGE,
    },
    {
      label: "returns null for a future birth date",
      birthDate: "2026-12-11",
      now: "2026-12-10T00:00:00.000Z",
      expected: null,
    },
    {
      label: "returns null for an impossible calendar date",
      birthDate: "2026-02-29",
      now: "2026-12-10T00:00:00.000Z",
      expected: null,
    },
  ] as const;

  it.each(cases)("$label", ({ birthDate, now, expected }) => {
    expect(calculateAgeYears(birthDate, new Date(now))).toBe(expected);
  });

  it("validates calendar dates strictly", () => {
    expect(isValidCalendarDate("2004-02-29")).toBe(true);
    expect(isValidCalendarDate("2005-02-29")).toBe(false);
    expect(isValidCalendarDate("2005-04-31")).toBe(false);
    expect(isValidCalendarDate("10-12-2005")).toBe(false);
  });
});

describe("public user mapping", () => {
  it("omits birthDate from the public user DTO", () => {
    const record: UserRecord = {
      id: "user-1",
      email: "alice@example.com",
      phoneNumber: null,
      signInProvider: "password",
      displayName: "Minh Anh",
      birthDate: "2002-05-14",
      isSuspended: false,
      createdAt: "2026-12-10T00:00:00.000Z",
      updatedAt: "2026-12-10T00:00:00.000Z",
    };

    const publicUser = toPublicUser(record);

    expect(publicUser.isAgeVerified).toBe(true);
    expect("birthDate" in publicUser).toBe(false);
  });
});
