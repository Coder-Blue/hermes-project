import { describe, expect, it } from "vitest";
import {
  type AgeRange,
  applyProfilePatch,
  createDefaultProfile,
  isValidAgeRange,
  normalizeStringList,
} from "../../src/domain/profile.js";

describe("profile domain", () => {
  it.each<{ range: AgeRange; expected: boolean }>([
    { range: { min: 18, max: 18 }, expected: true },
    { range: { min: 18, max: 35 }, expected: true },
    { range: { min: 25, max: 100 }, expected: true },
    { range: { min: 17, max: 25 }, expected: false },
    { range: { min: 30, max: 25 }, expected: false },
    { range: { min: 20, max: 101 }, expected: false },
    { range: { min: 18.5, max: 25 }, expected: false },
  ])("validates age range pair $range.min-$range.max -> $expected", ({ range, expected }) => {
    expect(isValidAgeRange(range)).toBe(expected);
  });

  it("normalizes and deduplicates tag lists case-insensitively", () => {
    expect(normalizeStringList(["  vi ", "VI", "", "   ", "en", "En"])).toEqual(["vi", "en"]);
  });

  it("applies partial patches without dropping existing nested fields", () => {
    const initial = createDefaultProfile("u-1", "2026-01-01T00:00:00.000Z");

    const first = applyProfilePatch(
      initial,
      {
        bio: "  Chao moi nguoi  ",
        languages: ["vi", "en"],
        dateMode: {
          enabled: true,
          matchableFields: ["interests", "ageRange"],
          preferences: {
            ageRange: { min: 20, max: 28 },
            smoking: "non_smoker",
          },
        },
      },
      "2026-01-02T00:00:00.000Z",
    );

    const second = applyProfilePatch(
      first,
      {
        bio: "   ",
        dateMode: {
          preferences: {
            interests: ["ca phe"],
          },
        },
      },
      "2026-01-03T00:00:00.000Z",
    );

    expect(second.bio).toBeNull();
    expect(second.languages).toEqual(["vi", "en"]);
    expect(second.dateMode.enabled).toBe(true);
    expect(second.dateMode.matchableFields).toEqual(["interests", "ageRange"]);
    expect(second.dateMode.preferences.ageRange).toEqual({ min: 20, max: 28 });
    expect(second.dateMode.preferences.smoking).toBe("non_smoker");
    expect(second.dateMode.preferences.interests).toEqual(["ca phe"]);
    expect(second.createdAt).toBe("2026-01-01T00:00:00.000Z");
    expect(second.updatedAt).toBe("2026-01-03T00:00:00.000Z");
  });
});
