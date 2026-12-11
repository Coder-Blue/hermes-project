import { type DateMatchableField, type UserProfile, normalizeStringList } from "./profile.js";
import { type UserRecord, calculateAgeYears } from "./user.js";

export type IdGenerator = () => string;

export const IMMEDIATE_LEAVE_WINDOW_MS = 10_000;
export const IMMEDIATE_LEAVE_THRESHOLD = 3;
export const QUEUE_COOLDOWN_MS = 30_000;

export type QueueEntry = {
  userId: string;
  joinedAt: string;
  dateMode: boolean;
};

export type UserPresence = {
  userId: string;
  online: boolean;
  updatedAt: string;
  expiresAt: string;
};

export type SparkState = "matched" | "active" | "ended" | "cancelled";

export type SparkSession = {
  id: string;
  userA: string;
  userB: string;
  dateMode: boolean;
  state: SparkState;
  createdAt: string;
  endedAt: string | null;
  endedBy: string | null;
  endReason: string | null;
};

export type PublicSparkSession = {
  id: string;
  userA: string;
  userB: string;
  dateMode: boolean;
  state: SparkState;
  createdAt: string;
  endedAt: string | null;
};

export type LeaveCooldownState = {
  consecutiveImmediateLeaves: number;
  cooldownUntilMs: number | null;
};

export function toPublicSparkSession(session: SparkSession): PublicSparkSession {
  return {
    id: session.id,
    userA: session.userA,
    userB: session.userB,
    dateMode: session.dateMode,
    state: session.state,
    createdAt: session.createdAt,
    endedAt: session.endedAt,
  };
}

export function createSparkSession(params: {
  id: string;
  userA: string;
  userB: string;
  dateMode: boolean;
  createdAt: string;
}): SparkSession {
  return {
    id: params.id,
    userA: params.userA,
    userB: params.userB,
    dateMode: params.dateMode,
    state: "matched",
    createdAt: params.createdAt,
    endedAt: null,
    endedBy: null,
    endReason: null,
  };
}

export function isLiveSpark(session: SparkSession): boolean {
  return session.state === "matched" || session.state === "active";
}

export function isUserInLiveSpark(session: SparkSession | null, userId: string): boolean {
  return (
    session !== null &&
    isLiveSpark(session) &&
    (session.userA === userId || session.userB === userId)
  );
}

export function endSparkSession(
  session: SparkSession,
  endedBy: string,
  endReason: string,
  endedAt: string,
): SparkSession {
  if (session.state === "ended" || session.state === "cancelled") {
    return { ...session };
  }

  return {
    ...session,
    state: "ended",
    endedAt,
    endedBy,
    endReason,
  };
}

function hasNormalizedOverlap(left: readonly string[], right: readonly string[]): boolean {
  if (left.length === 0 || right.length === 0) {
    return false;
  }

  const rightSet = new Set(normalizeStringList(right).map((item) => item.toLowerCase()));

  return normalizeStringList(left).some((item) => rightSet.has(item.toLowerCase()));
}

function isFieldEnforced(
  matchableFields: readonly DateMatchableField[],
  field: DateMatchableField,
): boolean {
  return matchableFields.includes(field);
}

export function satisfiesDatePreferences(
  seekerProfile: UserProfile,
  candidateUser: UserRecord,
  candidateProfile: UserProfile,
  now: Date,
): boolean {
  const { matchableFields, preferences } = seekerProfile.dateMode;

  if (isFieldEnforced(matchableFields, "ageRange") && preferences.ageRange !== null) {
    const candidateAge =
      candidateUser.birthDate === null ? null : calculateAgeYears(candidateUser.birthDate, now);

    if (
      candidateAge === null ||
      candidateAge < preferences.ageRange.min ||
      candidateAge > preferences.ageRange.max
    ) {
      return false;
    }
  }

  if (isFieldEnforced(matchableFields, "gender") && preferences.genders.length > 0) {
    if (
      candidateProfile.gender === null ||
      !preferences.genders.includes(candidateProfile.gender)
    ) {
      return false;
    }
  }

  if (isFieldEnforced(matchableFields, "languages") && preferences.languages.length > 0) {
    if (!hasNormalizedOverlap(preferences.languages, candidateProfile.languages)) {
      return false;
    }
  }

  if (isFieldEnforced(matchableFields, "interests") && preferences.interests.length > 0) {
    if (!hasNormalizedOverlap(preferences.interests, candidateProfile.interests)) {
      return false;
    }
  }

  if (
    isFieldEnforced(matchableFields, "smoking") &&
    preferences.smoking !== null &&
    preferences.smoking !== "any"
  ) {
    if (candidateProfile.smoking === null || candidateProfile.smoking !== preferences.smoking) {
      return false;
    }
  }

  return true;
}

export function canMatchInDateMode(params: {
  userA: UserRecord;
  profileA: UserProfile | undefined;
  userB: UserRecord;
  profileB: UserProfile | undefined;
  now: Date;
}): boolean {
  const { userA, profileA, userB, profileB, now } = params;

  if (profileA === undefined || profileB === undefined) {
    return false;
  }

  if (!profileA.dateMode.enabled || !profileB.dateMode.enabled) {
    return false;
  }

  return (
    satisfiesDatePreferences(profileA, userB, profileB, now) &&
    satisfiesDatePreferences(profileB, userA, profileA, now)
  );
}

export function isEligibleUserForMatching(user: UserRecord | undefined): user is UserRecord {
  return user !== undefined && !user.isSuspended && user.birthDate !== null;
}

export function selectCompatibleCandidates(params: {
  seekerId: string;
  dateMode: boolean;
  waitingEntries: readonly QueueEntry[];
  usersById: ReadonlyMap<string, UserRecord>;
  profilesById: ReadonlyMap<string, UserProfile>;
  activeUserIds: ReadonlySet<string>;
  excludedPartnerIds: ReadonlySet<string>;
  now: Date;
}): QueueEntry[] {
  const {
    seekerId,
    dateMode,
    waitingEntries,
    usersById,
    profilesById,
    activeUserIds,
    excludedPartnerIds,
    now,
  } = params;

  const seekerUser = usersById.get(seekerId);

  if (!isEligibleUserForMatching(seekerUser)) {
    return [];
  }

  const seekerProfile = profilesById.get(seekerId);

  return waitingEntries.filter((entry) => {
    if (entry.userId === seekerId) {
      return false;
    }

    if (entry.dateMode !== dateMode) {
      return false;
    }

    if (activeUserIds.has(entry.userId) || excludedPartnerIds.has(entry.userId)) {
      return false;
    }

    const candidateUser = usersById.get(entry.userId);

    if (!isEligibleUserForMatching(candidateUser)) {
      return false;
    }

    if (!dateMode) {
      return true;
    }

    return canMatchInDateMode({
      userA: seekerUser,
      profileA: seekerProfile,
      userB: candidateUser,
      profileB: profilesById.get(entry.userId),
      now,
    });
  });
}

export function createInitialCooldownState(): LeaveCooldownState {
  return {
    consecutiveImmediateLeaves: 0,
    cooldownUntilMs: null,
  };
}

export function recordQueueLeave(
  current: LeaveCooldownState,
  joinedAtMs: number,
  leftAtMs: number,
): LeaveCooldownState {
  const durationMs = Math.max(0, leftAtMs - joinedAtMs);

  if (durationMs > IMMEDIATE_LEAVE_WINDOW_MS) {
    return createInitialCooldownState();
  }

  const nextCount = current.consecutiveImmediateLeaves + 1;

  const cooldownUntilMs =
    nextCount >= IMMEDIATE_LEAVE_THRESHOLD ? leftAtMs + QUEUE_COOLDOWN_MS : null;

  return {
    consecutiveImmediateLeaves: nextCount,
    cooldownUntilMs,
  };
}

export function isCooldownActive(state: LeaveCooldownState, nowMs: number): boolean {
  return state.cooldownUntilMs !== null && nowMs < state.cooldownUntilMs;
}
