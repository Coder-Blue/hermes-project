export type {
  AuthFailureReason,
  AuthService,
  AuthServiceDeps,
  AuthSessionResult,
  VerifyAgeInput,
} from "../services/auth-service.js";

export type { EligibilityFailure } from "../services/eligibility.js";

export type {
  ProfileFailureReason,
  ProfileResult,
  ProfileService,
  ProfileServiceDependencies,
} from "../services/profile-service.js";

export type {
  BlockUserResult,
  CreateReportResult,
  FriendSummary,
  ListBlocksResult,
  ListFriendsResult,
  ListReportsResult,
  RemoveFriendResult,
  RoomBlockEvictor,
  SocialFailureReason,
  SocialService,
  SocialServiceDependencies,
  UnblockUserResult,
} from "../services/social-service.js";

export type {
  DecisionFailureReason,
  DecisionSubmissionOutcome,
  SparkDecisionDependencies,
} from "../services/spark-decision.js";

export type {
  BlockChecker,
  DomainEventPublisher,
  EndOrSkipSessionResult,
  JoinQueueOutcome,
  JoinQueueResult,
  LeaveQueueResult,
  SparkFailureReason,
  SparkService,
  SparkServiceDependencies,
  SparkStatusResult,
  SubmitDecisionResult,
} from "../services/spark-service.js";
