import { describe, expect, it } from "vitest";
import {
  IMMEDIATE_LEAVE_THRESHOLD,
  IMMEDIATE_LEAVE_WINDOW_MS,
  QUEUE_COOLDOWN_MS,
  canMatchInDateMode,
  createInitialCooldownState,
  createSparkSession,
  endSparkSession,
  isCooldownActive,
  isLiveSpark,
  isUserInLiveSpark,
  recordQueueLeave,
  selectCompatibleCandidates,
  toPublicSparkSession,
} from "../../src/domain/matching.js";
import { createDefaultProfile } from "../../src/domain/profile.js";
import type { UserRecord } from "../../src/domain/user.js";

function makeVerifiedUser(id: string, birthDate: string | null, isSuspended = false): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: id,
    birthDate,
    isSuspended,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("matching domain", () => {
  const now = new Date("2026-06-01T00:00:00.000Z");

  it.each([
    {
      name: "matches when both users satisfy ageRange, gender, languages, interests, and smoking",
      birthA: "2000-01-01",
      birthB: "2002-01-01",
      expected: true,
    },
    {
      name: "rejects when candidate age is outside seeker ageRange using real birthDate",
      birthA: "2000-01-01",
      birthB: "1990-01-01",
      expected: false,
    },
    {
      name: "rejects when seeker age is outside candidate ageRange",
      birthA: "1985-01-01",
      birthB: "2002-01-01",
      expected: false,
    },
  ])("$name", ({ birthA, birthB, expected }) => {
    const userA = makeVerifiedUser("user-a", birthA);
    const userB = makeVerifiedUser("user-b", birthB);

    const profileA = {
      ...createDefaultProfile("user-a", "2026-01-01T00:00:00.000Z"),
      gender: "man" as const,
      languages: ["vi", "en"],
      interests: ["coffee", "music"],
      smoking: "non_smoker" as const,
      dateMode: {
        enabled: true,
        matchableFields: [
          "ageRange" as const,
          "gender" as const,
          "languages" as const,
          "interests" as const,
          "smoking" as const,
        ],
        preferences: {
          ageRange: { min: 22, max: 28 },
          genders: ["woman" as const],
          languages: ["vi"],
          interests: ["coffee"],
          smoking: "non_smoker" as const,
        },
      },
    };

    const profileB = {
      ...createDefaultProfile("user-b", "2026-01-01T00:00:00.000Z"),
      gender: "woman" as const,
      languages: ["vi"],
      interests: ["COFFEE"],
      smoking: "non_smoker" as const,
      dateMode: {
        enabled: true,
        matchableFields: ["ageRange" as const, "gender" as const],
        preferences: {
          ageRange: { min: 24, max: 30 },
          genders: ["man" as const],
          languages: [],
          interests: [],
          smoking: null,
        },
      },
    };

    expect(
      canMatchInDateMode({
        userA,
        profileA,
        userB,
        profileB,
        now,
      }),
    ).toBe(expected);
  });

  it("never matches when either profile disables dateMode", () => {
    const userA = makeVerifiedUser("user-a", "2000-01-01");
    const userB = makeVerifiedUser("user-b", "2000-01-01");

    const profileA = {
      ...createDefaultProfile("user-a", "2026-01-01T00:00:00.000Z"),
      dateMode: {
        ...createDefaultProfile("user-a", "2026-01-01T00:00:00.000Z").dateMode,
        enabled: true,
      },
    };

    const profileB = createDefaultProfile("user-b", "2026-01-01T00:00:00.000Z");

    expect(
      canMatchInDateMode({
        userA,
        profileA,
        userB,
        profileB,
        now,
      }),
    ).toBe(false);
  });

  it("does not apply preferences for fields the user did not mark matchable", () => {
    const userA = makeVerifiedUser("user-a", "2000-01-01");
    const userB = makeVerifiedUser("user-b", "1990-01-01");

    const profileA = {
      ...createDefaultProfile("user-a", "2026-01-01T00:00:00.000Z"),
      dateMode: {
        enabled: true,
        matchableFields: [],
        preferences: {
          ageRange: { min: 18, max: 20 },
          genders: ["woman" as const],
          languages: [],
          interests: [],
          smoking: null,
        },
      },
    };

    const profileB = {
      ...createDefaultProfile("user-b", "2026-01-01T00:00:00.000Z"),
      dateMode: {
        enabled: true,
        matchableFields: [],
        preferences: {
          ageRange: { min: 18, max: 20 },
          genders: ["woman" as const],
          languages: [],
          interests: [],
          smoking: null,
        },
      },
    };

    expect(
      canMatchInDateMode({
        userA,
        profileA,
        userB,
        profileB,
        now,
      }),
    ).toBe(true);
  });

  it("filters self, active users, excluded partners, and mismatched modes", () => {
    const usersById = new Map<string, UserRecord>([
      ["self", makeVerifiedUser("self", "2000-01-01")],
      ["active-u", makeVerifiedUser("active-u", "2000-01-01")],
      ["blocked-u", makeVerifiedUser("blocked-u", "2000-01-01")],
      ["date-u", makeVerifiedUser("date-u", "2000-01-01")],
      ["valid-u", makeVerifiedUser("valid-u", "2000-01-01")],
    ]);

    const compatible = selectCompatibleCandidates({
      seekerId: "self",
      dateMode: false,
      waitingEntries: [
        { userId: "self", joinedAt: "2026-06-01T00:00:00.000Z", dateMode: false },
        { userId: "active-u", joinedAt: "2026-06-01T00:00:01.000Z", dateMode: false },
        { userId: "blocked-u", joinedAt: "2026-06-01T00:00:02.000Z", dateMode: false },
        { userId: "date-u", joinedAt: "2026-06-01T00:00:03.000Z", dateMode: true },
        { userId: "valid-u", joinedAt: "2026-06-01T00:00:04.000Z", dateMode: false },
      ],
      usersById,
      profilesById: new Map(),
      activeUserIds: new Set(["active-u"]),
      excludedPartnerIds: new Set(["blocked-u"]),
      now,
    });

    expect(compatible.map((entry) => entry.userId)).toEqual(["valid-u"]);
  });

  it("triggers cooldown after repeated immediate leaves and resets after a normal wait", () => {
    let state = createInitialCooldownState();

    for (let i = 0; i < IMMEDIATE_LEAVE_THRESHOLD; i += 1) {
      const joinedAtMs = i * 5_000;
      state = recordQueueLeave(state, joinedAtMs, joinedAtMs + IMMEDIATE_LEAVE_WINDOW_MS);
    }

    const triggerAtMs = (IMMEDIATE_LEAVE_THRESHOLD - 1) * 5_000 + IMMEDIATE_LEAVE_WINDOW_MS;

    expect(isCooldownActive(state, triggerAtMs + 1_000)).toBe(true);
    expect(isCooldownActive(state, triggerAtMs + QUEUE_COOLDOWN_MS)).toBe(false);

    const resetState = recordQueueLeave(state, 100_000, 100_000 + IMMEDIATE_LEAVE_WINDOW_MS + 1);
    expect(resetState).toEqual(createInitialCooldownState());
  });

  it("strips private end metadata when mapping to PublicSparkSession", () => {
    const session = createSparkSession({
      id: "spark-1",
      userA: "user-a",
      userB: "user-b",
      dateMode: false,
      createdAt: "2026-06-01T00:00:00.000Z",
    });

    const ended = endSparkSession(session, "user-a", "skipped", "2026-06-01T00:01:00.000Z");
    const pub = toPublicSparkSession(ended);

    expect(pub).toEqual({
      id: "spark-1",
      userA: "user-a",
      userB: "user-b",
      dateMode: false,
      state: "ended",
      createdAt: "2026-06-01T00:00:00.000Z",
      endedAt: "2026-06-01T00:01:00.000Z",
    });
    expect("endedBy" in pub).toBe(false);
    expect("endReason" in pub).toBe(false);
  });

  it("classifies live Spark states and participating users", () => {
    const matched = createSparkSession({
      id: "spark-live",
      userA: "user-a",
      userB: "user-b",
      dateMode: false,
      createdAt: "2026-06-01T00:00:00.000Z",
    });

    expect(isLiveSpark(matched)).toBe(true);
    expect(isLiveSpark({ ...matched, state: "active" })).toBe(true);
    expect(isLiveSpark({ ...matched, state: "ended" })).toBe(false);
    expect(isLiveSpark({ ...matched, state: "cancelled" })).toBe(false);

    expect(isUserInLiveSpark(matched, "user-a")).toBe(true);
    expect(isUserInLiveSpark(matched, "user-b")).toBe(true);
    expect(isUserInLiveSpark(matched, "outsider")).toBe(false);
    expect(isUserInLiveSpark(null, "user-a")).toBe(false);
    expect(isUserInLiveSpark({ ...matched, state: "ended" }, "user-a")).toBe(false);
  });
});
