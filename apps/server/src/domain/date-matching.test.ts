import { describe, expect, it } from "vitest";
import { type QueueCandidate, selectQueueMatch } from "./date-matching.js";
import { createDefaultProfile } from "./user.js";

function makeCandidate(
  userId: string,
  joinedAt: string,
  overrides: {
    dateModeEnabled?: boolean;
    gender?: "male" | "female" | "non_binary" | "prefer_not_to_say";
    interests?: readonly string[];
    languages?: readonly string[];
    smokingPreference?: "non_smoker" | "occasional" | "smoker" | "prefer_not_to_say";
    ageYears?: number;
    preferredGenders?: readonly ("male" | "female" | "non_binary" | "prefer_not_to_say")[];
    allowSmoker?: boolean;
  } = {},
): QueueCandidate {
  const base = createDefaultProfile(userId, userId, joinedAt);

  return {
    userId,
    joinedAt,
    dateModeEnabled: overrides.dateModeEnabled ?? false,
    ageYears: overrides.ageYears ?? 24,
    profile: {
      ...base,
      gender: overrides.gender ?? "prefer_not_to_say",
      interests: overrides.interests ?? [],
      languages: overrides.languages ?? ["vi"],
      smokingPreference: overrides.smokingPreference ?? "non_smoker",
      dateModeEnabled: overrides.dateModeEnabled ?? false,
      matchableFields: ["interests", "languages", "gender", "smoking_preference"],
      datePreferences: {
        preferredGenders: overrides.preferredGenders ?? [],
        minAge: 20,
        maxAge: 30,
        preferredLanguages: ["vi"],
        allowSmoker: overrides.allowSmoker ?? false,
      },
    },
  };
}

describe("date-matching", () => {
  it("excludes blocked and self candidates", () => {
    const seeker = makeCandidate("u1", "2026-12-10T07:00:00Z");
    const blocked = makeCandidate("u2", "2026-12-10T07:00:01Z");

    const match = selectQueueMatch(seeker, [seeker, blocked], {
      blockedUserIds: new Set(["u2"]),
      excludedUserIds: new Set(),
    });

    expect(match).toBeNull();
  });

  it("prefers higher compatibility score in date mode", () => {
    const seeker = makeCandidate("u1", "2026-12-10T07:00:00Z", {
      dateModeEnabled: true,
      gender: "male",
      interests: ["coffee", "music", "travel"],
      preferredGenders: ["female"],
    });

    const lowMatch = makeCandidate("u2", "2026-12-10T07:00:01Z", {
      dateModeEnabled: true,
      gender: "female",
      interests: ["gaming"],
      preferredGenders: ["male"],
    });

    const highMatch = makeCandidate("u3", "2026-12-10T07:00:02Z", {
      dateModeEnabled: true,
      gender: "female",
      interests: ["coffee", "music"],
      preferredGenders: ["male"],
    });

    const match = selectQueueMatch(seeker, [lowMatch, highMatch], {
      blockedUserIds: new Set(),
      excludedUserIds: new Set(),
    });

    expect(match?.userId).toBe("u3");
  });

  it("falls back to normal queue when no date-mode candidate passes filters", () => {
    const seeker = makeCandidate("u1", "2026-12-10T07:00:00Z", {
      dateModeEnabled: true,
      preferredGenders: ["female"],
      allowSmoker: false,
    });

    const normalCandidate = makeCandidate("u2", "2026-12-10T07:00:01Z", {
      dateModeEnabled: false,
    });

    const match = selectQueueMatch(seeker, [normalCandidate], {
      blockedUserIds: new Set(),
      excludedUserIds: new Set(),
    });

    expect(match?.userId).toBe("u2");
  });
});
