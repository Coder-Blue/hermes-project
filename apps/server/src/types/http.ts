import type { Context, Hono, MiddlewareHandler } from "hono";
import type { AuthPrincipal, IdGenerator, TokenVerifier } from "./domain.js";
import type { RealtimeHub } from "./realtime.js";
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
import type {
  AuthService,
  BlockChecker,
  ChatService,
  DomainEventPublisher,
  ProfileService,
  RoomBlockEvictor,
  RoomService,
  SocialService,
  SparkService,
} from "./services.js";
import type { Clock, EnvSource, IdempotencyStore } from "./runtime.js";

export type AppVariables = {
  requestId: string;
  auth: AuthPrincipal;
};

export type AppEnv = { Variables: AppVariables };

export type AppContext = Context<AppEnv>;

export type AppMiddleware = MiddlewareHandler<AppEnv>;

export type AppRouter = Hono<AppEnv>;

export type RealtimeServerRuntime = {
  app: AppRouter;
  realtimeHub: RealtimeHub;
};

export type AppDependencies = {
  envSource?: EnvSource;
  tokenVerifier?: TokenVerifier | null;
  userRepository?: UserRepository;
  profileRepository?: ProfileRepository;
  queueRepository?: QueueRepository;
  sparkRepository?: SparkRepository;
  decisionRepository?: DecisionRepository;
  friendshipRepository?: FriendshipRepository;
  blockRepository?: BlockRepository;
  conversationRepository?: ConversationRepository;
  messageRepository?: MessageRepository;
  reportRepository?: ReportRepository;
  roomRepository?: RoomRepository;
  realtimeHub?: RealtimeHub;
  presenceLeaseMs?: number;
  idleTimeoutMs?: number;
  idempotencyStore?: IdempotencyStore;
  clock?: Clock;
  idGenerator?: IdGenerator;
  isBlocked?: BlockChecker;
  evictFromRooms?: RoomBlockEvictor;
  onEvent?: DomainEventPublisher;
};

export type V1RouterServices = {
  auth: AuthService;
  profile: ProfileService;
  spark: SparkService;
  social: SocialService;
  chat: ChatService;
  rooms: RoomService;
};
