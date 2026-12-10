export type SparkState = "queued" | "matched" | "active" | "ended" | "cancelled";

export type SparkEndReason = "user_left" | "partner_left" | "blocked" | "timeout" | "cancelled";

export interface SparkSession {
  readonly id: string;
  readonly userA: string;
  readonly userB: string;
  readonly isDateMode: boolean;
  readonly state: SparkState;
  readonly matchedAt: string;
  readonly startedAt: string | null;
  readonly endedAt: string | null;
  readonly endedBy: string | null;
  readonly endReason: SparkEndReason | null;
}

export type SparkTransitionResult =
  | { readonly ok: true; readonly session: SparkSession }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

/**
 * Checks if a user belongs to the Spark session.
 */
export function isSparkParticipant(session: SparkSession, userId: string): boolean {
  return session.userA === userId || session.userB === userId;
}

/**
 * Returns the partner user id for a participant, or null if not a participant.
 */
export function getSparkPartnerId(session: SparkSession, userId: string): string | null {
  if (session.userA === userId) {
    return session.userB;
  }

  if (session.userB === userId) {
    return session.userA;
  }

  return null;
}

/**
 * Creates a newly matched Spark session between two eligible users.
 */
export function createMatchedSpark(
  id: string,
  userA: string,
  userB: string,
  isDateMode: boolean,
  matchedAt: string,
): SparkSession {
  return {
    id,
    userA,
    userB,
    isDateMode,
    state: "matched",
    matchedAt,
    startedAt: null,
    endedAt: null,
    endedBy: null,
    endReason: null,
  };
}

/**
 * Transitions a matched Spark into active once media/signaling connects.
 */
export function activateSpark(session: SparkSession, nowIso: string): SparkTransitionResult {
  if (session.state === "active") {
    return { ok: true, session };
  }

  if (session.state !== "matched") {
    return {
      ok: false,
      code: "SPARK_INVALID_STATE",
      message: "Cuộc trò chuyện này không thể bắt đầu ở trạng thái hiện tại.",
    };
  }

  return {
    ok: true,
    session: {
      ...session,
      state: "active",
      startedAt: nowIso,
    },
  };
}

/**
 * Transitions a matched or active Spark to terminal ended state.
 */
export function endSpark(
  session: SparkSession,
  endedBy: string,
  reason: SparkEndReason,
  nowIso: string,
): SparkTransitionResult {
  if (session.state === "ended" || session.state === "cancelled") {
    return { ok: true, session };
  }

  return {
    ok: true,
    session: {
      ...session,
      state: "ended",
      endedAt: nowIso,
      endedBy,
      endReason: reason,
    },
  };
}
