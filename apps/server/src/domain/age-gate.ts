export const MINIMUM_USER_AGE = 18;

export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface Clock {
  nowIso(): string;
  todayUtc(): CalendarDate;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isLeapYear(year: number): boolean {
  if (year % 400 === 0) {
    return true;
  }

  if (year % 100 === 0) {
    return false;
  }

  return year % 4 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/**
 * Parses a strict YYYY-MM-DD calendar date and rejects impossible dates.
 */
export function parseIsoCalendarDate(value: string): CalendarDate | null {
  const match = ISO_DATE_PATTERN.exec(value.trim());

  if (match === null) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12) {
    return null;
  }

  const maxDay = daysInMonth(year, month);

  if (day < 1 || day > maxDay) {
    return null;
  }

  return { year, month, day };
}

function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  if (a.year !== b.year) {
    return a.year - b.year;
  }

  if (a.month !== b.month) {
    return a.month - b.month;
  }

  return a.day - b.day;
}

/**
 * Checks whether a person born on `dateOfBirth` is at least `minimumAge` on `today`.
 */
export function isAtLeastAge(
  dateOfBirth: CalendarDate,
  today: CalendarDate,
  minimumAge: number,
): boolean {
  if (minimumAge < 0 || compareCalendarDates(dateOfBirth, today) > 0) {
    return false;
  }

  let age = today.year - dateOfBirth.year;

  const hasNotHadBirthdayThisYear =
    today.month < dateOfBirth.month ||
    (today.month === dateOfBirth.month && today.day < dateOfBirth.day);

  if (hasNotHadBirthdayThisYear) {
    age -= 1;
  }

  return age >= minimumAge;
}

/**
 * Converts a Date into a UTC CalendarDate.
 */
export function toUtcCalendarDate(date: Date): CalendarDate {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}
