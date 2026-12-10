import type { MatchableField, UserProfile } from "./user.js";

export const DATE_MATCH_WEIGHTS = {
  interests: 40,
  languages: 25,
  gender: 20,
  smokingPreference: 15,
} as const;

export interface QueueCandidate {
  readonly userId: string;
  readonly joinedAt: string;
  readonly dateModeEnabled: boolean;
  readonly profile: UserProfile;
  readonly ageYears: number;
}

export interface MatchEligibilityContext {
  readonly blockedUserIds: ReadonlySet<string>;
  readonly excludedUserIds: ReadonlySet<string>;
}

/**
 * Checks hard eligibility rules (not self, not blocked, not on cooldown).
 */
export function isEligibleBaseCandidate(
  requesterId: string,
  candidateId: string,
  context: MatchEligibilityContext,
): boolean {
  if (requesterId === candidateId) {
    return false;
  }

  if (context.blockedUserIds.has(candidateId)) {
    return false;
  }

  if (context.excludedUserIds.has(candidateId)) {
    return false;
  }

  return true;
}

function hasField(fields: readonly MatchableField[], field: MatchableField): boolean {
  return fields.includes(field);
}

function countOverlap(left: readonly string[], right: readonly string[]): number {
  const rightSet = new Set(right.map((item) => item.toLowerCase()));
  let matches = 0;

  for (const item of left) {
    if (rightSet.has(item.toLowerCase())) {
      matches += 1;
    }
  }

  return matches;
}

/**
 * Checks whether a candidate satisfies explicit Date mode hard filters.
 */
export function passesDateHardFilters(seeker: QueueCandidate, candidate: QueueCandidate): boolean {
  const prefs = seeker.profile.datePreferences;

  if (candidate.ageYears < prefs.minAge || candidate.ageYears > prefs.maxAge) {
    return false;
  }

  if (
    prefs.preferredGenders.length > 0 &&
    !prefs.preferredGenders.includes(candidate.profile.gender)
  ) {
    return false;
  }

  if (!prefs.allowSmoker && candidate.profile.smokingPreference === "smoker") {
    return false;
  }

  if (
    prefs.preferredLanguages.length > 0 &&
    countOverlap(prefs.preferredLanguages, candidate.profile.languages) === 0
  ) {
    return false;
  }

  return true;
}

/**
 * Computes a private compatibility score using only explicit matchable fields.
 * Never exposed to clients.
 */
export function scoreDateCompatibility(seeker: QueueCandidate, candidate: QueueCandidate): number {
  let score = 0;
  const seekerFields = seeker.profile.matchableFields;
  const candidateFields = candidate.profile.matchableFields;

  if (hasField(seekerFields, "interests") && hasField(candidateFields, "interests")) {
    const sharedInterests = countOverlap(seeker.profile.interests, candidate.profile.interests);

    score += Math.min(sharedInterests * 10, DATE_MATCH_WEIGHTS.interests);
  }

  if (hasField(seekerFields, "languages") && hasField(candidateFields, "languages")) {
    const sharedLanguages = countOverlap(seeker.profile.languages, candidate.profile.languages);

    if (sharedLanguages > 0) {
      score += DATE_MATCH_WEIGHTS.languages;
    }
  }

  if (
    hasField(seekerFields, "gender") &&
    seeker.profile.datePreferences.preferredGenders.includes(candidate.profile.gender)
  ) {
    score += DATE_MATCH_WEIGHTS.gender;
  }

  if (
    hasField(seekerFields, "smoking_preference") &&
    hasField(candidateFields, "smoking_preference") &&
    seeker.profile.smokingPreference === candidate.profile.smokingPreference
  ) {
    score += DATE_MATCH_WEIGHTS.smokingPreference;
  }

  return score;
}

/**
 * Selects the best eligible match from the queue.
 * Date mode prefers compatible Date-mode candidates and falls back to normal queue.
 */
export function selectQueueMatch(
  seeker: QueueCandidate,
  pool: readonly QueueCandidate[],
  context: MatchEligibilityContext,
): QueueCandidate | null {
  const eligible = pool.filter((candidate) =>
    isEligibleBaseCandidate(seeker.userId, candidate.userId, context),
  );

  if (eligible.length === 0) {
    return null;
  }

  if (seeker.dateModeEnabled) {
    const dateCandidates = eligible.filter(
      (candidate) =>
        candidate.dateModeEnabled &&
        passesDateHardFilters(seeker, candidate) &&
        passesDateHardFilters(candidate, seeker),
    );

    if (dateCandidates.length > 0) {
      let bestCandidate: QueueCandidate | null = null;
      let bestScore = -1;

      for (const candidate of dateCandidates) {
        const mutualScore =
          scoreDateCompatibility(seeker, candidate) + scoreDateCompatibility(candidate, seeker);

        if (mutualScore > bestScore) {
          bestScore = mutualScore;
          bestCandidate = candidate;
        }
      }

      return bestCandidate;
    }
  }

  // Fallback to oldest eligible entry in the normal queue.
  let earliest = eligible[0] ?? null;

  for (const candidate of eligible) {
    if (earliest !== null && candidate.joinedAt < earliest.joinedAt) {
      earliest = candidate;
    }
  }

  return earliest;
}
