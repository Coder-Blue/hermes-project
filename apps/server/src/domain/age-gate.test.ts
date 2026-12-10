import { describe, expect, it } from "vitest";
import { isAtLeastAge, parseIsoCalendarDate } from "./age-gate.js";

describe("age-gate", () => {
  it("parses valid calendar dates including leap days", () => {
    expect(parseIsoCalendarDate("2004-02-29")).toEqual({
      year: 2004,
      month: 2,
      day: 29,
    });
    expect(parseIsoCalendarDate("2005-02-29")).toBeNull();
    expect(parseIsoCalendarDate("2005-13-01")).toBeNull();
    expect(parseIsoCalendarDate("not-a-date")).toBeNull();
  });

  it("enforces minimum age on exact birthday boundary", () => {
    const today = { year: 2026, month: 12, day: 10 };

    expect(isAtLeastAge({ year: 2008, month: 12, day: 10 }, today, 18)).toBe(true);
    expect(isAtLeastAge({ year: 2008, month: 12, day: 11 }, today, 18)).toBe(false);
    expect(isAtLeastAge({ year: 2027, month: 1, day: 1 }, today, 18)).toBe(false);
  });
});
