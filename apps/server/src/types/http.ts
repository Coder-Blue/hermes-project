import type { Context, Hono, MiddlewareHandler } from "hono";
import type { CallService } from "./call-services.js";
import type { AuthPrincipal, IdGenerator, TokenVerifier } from "./domain.js";
import type { RealtimeHub, RealtimeRelay } from "./realtime.js";
import type {
  BlockRepository,
  CallRepository,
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
  Clock,
  EnvSource,
  IdempotencyStore,
  MetricsRegistry,
  RateLimiter,
  ReadinessProbe,
} from "./runtime.js";
import type {
  AuthService,
  BlockChecker,
  CallPairTerminator,
  ChatService,
  DomainEventPublisher,
  ProfileService,
  RoomBlockEvictor,
  RoomService,
  SfuTokenIssuer,
  SocialService,
  SparkService,
} from "./services.js";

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
  callService: CallService;
  realtimeRelay: RealtimeRelay | null;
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
  callRepository?: CallRepository;
  sfuTokenIssuer?: SfuTokenIssuer | null;
  realtimeHub?: RealtimeHub;
  realtimeRelay?: RealtimeRelay;
  presenceLeaseMs?: number;
  idleTimeoutMs?: number;
  callRingTimeoutSeconds?: number;
  maxBodyBytes?: number;
  rateLimiter?: RateLimiter;
  readinessProbe?: ReadinessProbe;
  metrics?: MetricsRegistry;
  idempotencyStore?: IdempotencyStore;
  clock?: Clock;
  idGenerator?: IdGenerator;
  isBlocked?: BlockChecker;
  evictFromRooms?: RoomBlockEvictor;
  endCallsBetweenUsers?: CallPairTerminator;
  onEvent?: DomainEventPublisher;
};

export type V1RouterServices = {
  auth: AuthService;
  profile: ProfileService;
  spark: SparkService;
  social: SocialService;
  chat: ChatService;
  rooms: RoomService;
  calls: CallService;
};
