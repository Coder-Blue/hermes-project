export type { AuthPrincipal, TokenVerifier } from "../domain/auth.js";

export type {
  ConnectDecisionRecord,
  DecisionChoice,
  DecisionEligibilityResult,
  PublicDecisionReceipt,
} from "../domain/decision.js";

export type {
  IdGenerator,
  LeaveCooldownState,
  PublicSparkSession,
  QueueEntry,
  SparkSession,
  SparkState,
  UserPresence,
} from "../domain/matching.js";

export type {
  AgeRange,
  DateMatchableField,
  DateModePatch,
  DateModeSettings,
  DatePreferences,
  DatePreferencesPatch,
  Gender,
  ProfilePatch,
  SmokingHabit,
  SmokingPreference,
  UserProfile,
} from "../domain/profile.js";

export type {
  BlockRecord,
  CanonicalUserPair,
  ConversationRecord,
  DomainEvent,
  FriendUser,
  FriendshipRecord,
  ReportCategory,
  ReportRecord,
  ReportStatus,
} from "../domain/social.js";

export type { PublicUser, UserRecord } from "../domain/user.js";
