import type {
  AuthPrincipal,
  BlockRecord,
  CallEndReason,
  DecisionChoice,
  DomainEvent,
  FriendUser,
  IdGenerator,
  MessageRecord,
  ProfilePatch,
  PublicDecisionReceipt,
  PublicSparkSession,
  PublicUser,
  QueueEntry,
  ReportCategory,
  ReportRecord,
  RoomParticipantRole,
  RoomState,
  UserPresence,
  UserProfile,
} from "./domain.js";
import type {
  BlockRepository,
  ConversationRepository,
  DecisionRepository,
  FriendshipRepository,
  MessageRepository,
  ProfileRepository,
  QueueRepository,
  ReportRepository,
  RoomRepository,
  SparkRepository,
  UserRepository,
} from "./repositories.js";
import type { Clock, IdempotencyStore } from "./runtime.js";

export type AuthFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "DATE_OF_BIRTH_IMMUTABLE"
  | "INVALID_BIRTH_DATE"
  | "UNDERAGE";

export type AuthSessionResult =
  | {
      ok: true;
      user: PublicUser;
      needsAgeVerification: boolean;
    }
  | {
      ok: false;
      reason: AuthFailureReason;
    };

export type VerifyAgeInput = {
  birthDate: string;
  displayName: string;
};

export type AuthService = {
  getSession(principal: AuthPrincipal): Promise<AuthSessionResult>;
  verifyAge(principal: AuthPrincipal, input: VerifyAgeInput): Promise<AuthSessionResult>;
};

export type AuthServiceDeps = {
  users: UserRepository;
  clock: Clock;
};

export type EligibilityFailure = "ACCOUNT_SUSPENDED" | "AGE_VERIFICATION_REQUIRED";

export type ProfileFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "INVALID_AGE_RANGE";

export type ProfileResult =
  | { ok: true; profile: UserProfile }
  | { ok: false; reason: ProfileFailureReason };

export type ProfileServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  clock: Clock;
};

export type ProfileService = {
  getProfile(principal: AuthPrincipal): Promise<ProfileResult>;
  updateProfile(principal: AuthPrincipal, patch: ProfilePatch): Promise<ProfileResult>;
};

export type SocialFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "CANNOT_FRIEND_SELF"
  | "CANNOT_BLOCK_SELF"
  | "USER_NOT_FOUND"
  | "SELF_REPORT_NOT_ALLOWED"
  | "REPORTED_USER_NOT_FOUND"
  | "SPARK_NOT_FOUND"
  | "REPORT_SPARK_FORBIDDEN"
  | "IDEMPOTENCY_KEY_REUSED";

export type FriendSummary = {
  friendshipId: string;
  user: FriendUser;
  bio: string | null;
  avatarUrl: string | null;
  connectedAt: string;
};

export type ListFriendsResult =
  | { ok: true; friends: FriendSummary[] }
  | { ok: false; reason: SocialFailureReason };

export type ListFriendsPresenceResult =
  | { ok: true; presences: UserPresence[] }
  | { ok: false; reason: SocialFailureReason };

export type BatchPresenceResolver = (userIds: readonly string[]) => Promise<UserPresence[]>;

export type RemoveFriendResult =
  | { ok: true; removed: boolean }
  | { ok: false; reason: SocialFailureReason };

export type BlockUserResult =
  | { ok: true; block: BlockRecord }
  | { ok: false; reason: SocialFailureReason };

export type UnblockUserResult =
  | { ok: true; unblocked: boolean }
  | { ok: false; reason: SocialFailureReason };

export type ListBlocksResult =
  | { ok: true; blocks: BlockRecord[] }
  | { ok: false; reason: SocialFailureReason };

export type CreateReportResult =
  | { ok: true; report: ReportRecord }
  | { ok: false; reason: SocialFailureReason };

export type ListReportsResult =
  | { ok: true; reports: ReportRecord[] }
  | { ok: false; reason: SocialFailureReason };

export type RoomBlockEvictor = (userA: string, userB: string) => Promise<void> | void;

export type CallPairTerminator = (
  userA: string,
  userB: string,
  endedBy: string,
  reason: Extract<CallEndReason, "blocked" | "unfriended">,
) => Promise<void> | void;

export type SocialServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  sparks: SparkRepository;
  friendships: FriendshipRepository;
  blocks: BlockRepository;
  reports: ReportRepository;
  idempotency: IdempotencyStore;
  clock: Clock;
  idGenerator: IdGenerator;
  evictFromRooms?: RoomBlockEvictor | undefined;
  endCallsBetweenUsers?: CallPairTerminator | undefined;
  resolvePresences?: BatchPresenceResolver | undefined;
  onEvent?: DomainEventPublisher | undefined;
};

export type SocialService = {
  listFriends(principal: AuthPrincipal): Promise<ListFriendsResult>;
  listFriendsPresence(principal: AuthPrincipal): Promise<ListFriendsPresenceResult>;
  removeFriend(principal: AuthPrincipal, friendId: string): Promise<RemoveFriendResult>;
  listBlocks(principal: AuthPrincipal): Promise<ListBlocksResult>;
  blockUser(
    principal: AuthPrincipal,
    params: { userId: string; idempotencyKey: string },
  ): Promise<BlockUserResult>;
  unblockUser(principal: AuthPrincipal, userId: string): Promise<UnblockUserResult>;
  createReport(
    principal: AuthPrincipal,
    input: {
      reportedUserId: string;
      category: ReportCategory;
      description: string;
      sparkId?: string | undefined;
    },
  ): Promise<CreateReportResult>;
  listMyReports(principal: AuthPrincipal): Promise<ListReportsResult>;
};

export type DecisionFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "SPARK_NOT_FOUND"
  | "SPARK_NOT_ENDED"
  | "DECISION_WINDOW_CLOSED"
  | "DECISION_ALREADY_SUBMITTED"
  | "IDEMPOTENCY_KEY_REUSED";

export type DecisionSubmissionOutcome =
  | { ok: true; receipt: PublicDecisionReceipt }
  | { ok: false; reason: DecisionFailureReason };

export type SparkDecisionDependencies = {
  sparks: SparkRepository;
  decisions: DecisionRepository;
  friendships: FriendshipRepository;
  conversations: ConversationRepository;
  idempotency: IdempotencyStore;
  clock: Clock;
  decisionWindowSeconds: number;
  onEvent?: ((event: DomainEvent) => Promise<void> | void) | undefined;
  resolveEligibleUser: (uid: string) => Promise<DecisionFailureReason | null>;
  isPairBlocked: (userA: string, userB: string) => Promise<boolean>;
};

export type SparkFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "SPARK_ALREADY_ACTIVE"
  | "ALREADY_IN_QUEUE"
  | "QUEUE_COOLDOWN_ACTIVE"
  | "DATE_MODE_DISABLED"
  | "SPARK_NOT_FOUND"
  | "SPARK_NOT_ENDED"
  | "DECISION_WINDOW_CLOSED"
  | "DECISION_ALREADY_SUBMITTED"
  | "IDEMPOTENCY_KEY_REUSED";

export type JoinQueueOutcome =
  | { status: "queued"; entry: QueueEntry }
  | { status: "matched"; session: PublicSparkSession };

export type JoinQueueResult =
  | { ok: true; outcome: JoinQueueOutcome }
  | { ok: false; reason: SparkFailureReason };

export type LeaveQueueResult =
  | { ok: true; left: boolean }
  | { ok: false; reason: SparkFailureReason };

export type SparkStatusResult =
  | {
      ok: true;
      activeSession: PublicSparkSession | null;
      queueEntry: QueueEntry | null;
      cooldownUntil: string | null;
    }
  | { ok: false; reason: SparkFailureReason };

export type EndOrSkipSessionResult =
  | { ok: true; session: PublicSparkSession }
  | { ok: false; reason: SparkFailureReason };

export type SubmitDecisionResult =
  | { ok: true; receipt: PublicDecisionReceipt }
  | { ok: false; reason: SparkFailureReason };

export type BlockChecker = (userA: string, userB: string) => Promise<boolean> | boolean;

export type DomainEventPublisher = (event: DomainEvent) => Promise<void> | void;

export type SparkServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  queue: QueueRepository;
  sparks: SparkRepository;
  decisions: DecisionRepository;
  friendships: FriendshipRepository;
  conversations: ConversationRepository;
  blocks: BlockRepository;
  idempotency: IdempotencyStore;
  clock: Clock;
  idGenerator: IdGenerator;
  decisionWindowSeconds?: number | undefined;
  isBlocked?: BlockChecker | undefined;
  onEvent?: DomainEventPublisher | undefined;
};

export type SparkService = {
  joinQueue(
    principal: AuthPrincipal,
    input: { dateMode?: boolean | undefined },
  ): Promise<JoinQueueResult>;
  leaveQueue(principal: AuthPrincipal): Promise<LeaveQueueResult>;
  getStatus(principal: AuthPrincipal): Promise<SparkStatusResult>;
  endSession(principal: AuthPrincipal, sessionId: string): Promise<EndOrSkipSessionResult>;
  skipSession(principal: AuthPrincipal, sessionId: string): Promise<EndOrSkipSessionResult>;
  submitDecision(
    principal: AuthPrincipal,
    params: { sessionId: string; decision: DecisionChoice; idempotencyKey: string },
  ): Promise<SubmitDecisionResult>;
};

export type ChatFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "CONVERSATION_NOT_FOUND"
  | "NOT_CONVERSATION_MEMBER"
  | "PAIR_BLOCKED"
  | "FRIENDSHIP_INACTIVE"
  | "INVALID_CURSOR"
  | "MESSAGE_NOT_FOUND"
  | "CANNOT_ACKNOWLEDGE_OWN_MESSAGE"
  | "CANNOT_READ_OWN_MESSAGE"
  | "IDEMPOTENCY_KEY_REUSED";

export type ConversationSummary = {
  id: string;
  friendshipId: string;
  partner: FriendUser;
  partnerAvatarUrl: string | null;
  createdAt: string;
  lastMessageAt: string | null;
};

export type ListConversationsResult =
  | { ok: true; conversations: ConversationSummary[] }
  | { ok: false; reason: ChatFailureReason };

export type ListMessagesResult =
  | { ok: true; messages: MessageRecord[]; nextCursor: string | null }
  | { ok: false; reason: ChatFailureReason };

export type SendMessageResult =
  | { ok: true; message: MessageRecord }
  | { ok: false; reason: ChatFailureReason };

export type AcknowledgeDeliveryResult =
  | { ok: true; messages: MessageRecord[] }
  | { ok: false; reason: ChatFailureReason };

export type MarkMessagesReadResult =
  | { ok: true; messages: MessageRecord[] }
  | { ok: false; reason: ChatFailureReason };

export type ChatServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  friendships: FriendshipRepository;
  blocks: BlockRepository;
  conversations: ConversationRepository;
  messages: MessageRepository;
  idempotency: IdempotencyStore;
  clock: Clock;
  idGenerator: IdGenerator;
  onEvent?: DomainEventPublisher | undefined;
};

export type ChatService = {
  listConversations(principal: AuthPrincipal): Promise<ListConversationsResult>;
  listMessages(
    principal: AuthPrincipal,
    params: { conversationId: string; cursor?: string | undefined; limit?: number | undefined },
  ): Promise<ListMessagesResult>;
  sendMessage(
    principal: AuthPrincipal,
    params: { conversationId: string; body: string; idempotencyKey: string },
  ): Promise<SendMessageResult>;
  acknowledgeDelivery(
    principal: AuthPrincipal,
    params: { conversationId: string; messageIds: readonly string[] },
  ): Promise<AcknowledgeDeliveryResult>;
  markMessagesRead(
    principal: AuthPrincipal,
    params: { conversationId: string; messageIds: readonly string[] },
  ): Promise<MarkMessagesReadResult>;
};

export type SfuTokenIssueInput = {
  roomId: string;
  userId: string;
  role: RoomParticipantRole;
  ttlSeconds?: number | undefined;
};

export type SfuTokenGrant = {
  serverUrl?: string;
  token: string;
  expiresAt: string;
  ttlSeconds: number;
  provider: string;
  verifiable: boolean;
};

export type SfuTokenIssuer = {
  readonly provider: string;
  readonly verifiable: boolean;
  issueRoomToken(input: SfuTokenIssueInput): Promise<SfuTokenGrant>;
};

export type RoomFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "ROOM_NOT_FOUND"
  | "ROOM_ENDED"
  | "ROOM_FULL"
  | "NOT_ROOM_PARTICIPANT"
  | "NOT_ROOM_OWNER"
  | "ROOM_BLOCKED_CONFLICT"
  | "SFU_NOT_CONFIGURED";

export type RoomParticipantView = {
  userId: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: RoomParticipantRole;
  joinedAt: string;
};

export type RoomDetails = {
  id: string;
  ownerId: string | null;
  title: string | null;
  state: RoomState;
  maxParticipants: number;
  participantCount: number;
  participants: RoomParticipantView[];
  createdAt: string;
  endedAt: string | null;
};

export type ListRoomsResult =
  | { ok: true; rooms: RoomDetails[] }
  | { ok: false; reason: RoomFailureReason };

export type CreateRoomResult =
  | { ok: true; room: RoomDetails }
  | { ok: false; reason: RoomFailureReason };

export type GetRoomResult =
  | { ok: true; room: RoomDetails }
  | { ok: false; reason: RoomFailureReason };

export type JoinRoomResult =
  | { ok: true; room: RoomDetails }
  | { ok: false; reason: RoomFailureReason };

export type LeaveRoomResult =
  | { ok: true; room: RoomDetails }
  | { ok: false; reason: RoomFailureReason };

export type EndRoomResult =
  | { ok: true; room: RoomDetails }
  | { ok: false; reason: RoomFailureReason };

export type IssueRoomSfuTokenResult =
  | { ok: true; grant: SfuTokenGrant }
  | { ok: false; reason: RoomFailureReason };

export type RoomServiceDependencies = {
  users: UserRepository;
  profiles: ProfileRepository;
  blocks: BlockRepository;
  rooms: RoomRepository;
  clock: Clock;
  idGenerator: IdGenerator;
  sfuTokenIssuer?: SfuTokenIssuer | null | undefined;
  onEvent?: DomainEventPublisher | undefined;
};

export type RoomService = {
  listMyRooms(principal: AuthPrincipal): Promise<ListRoomsResult>;
  createRoom(
    principal: AuthPrincipal,
    input: { title?: string | null | undefined; maxParticipants?: number | undefined },
  ): Promise<CreateRoomResult>;
  getRoom(principal: AuthPrincipal, roomId: string): Promise<GetRoomResult>;
  joinRoom(principal: AuthPrincipal, roomId: string): Promise<JoinRoomResult>;
  leaveRoom(principal: AuthPrincipal, roomId: string): Promise<LeaveRoomResult>;
  endRoom(principal: AuthPrincipal, roomId: string): Promise<EndRoomResult>;
  issueSfuToken(principal: AuthPrincipal, roomId: string): Promise<IssueRoomSfuTokenResult>;
  evictBlockedPair(blockerId: string, blockedUserId: string): Promise<void>;
};
