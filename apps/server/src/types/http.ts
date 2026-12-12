import type { NodeWebSocket } from "@hono/node-ws";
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
  injectWebSocket: NodeWebSocket["injectWebSocket"];
  realtimeHub: RealtimeHub;
};

export type AppDependencies = {
  envSource?: EnvSource | undefined;
  tokenVerifier?: TokenVerifier | null | undefined;
  userRepository?: UserRepository | undefined;
  profileRepository?: ProfileRepository | undefined;
  queueRepository?: QueueRepository | undefined;
  sparkRepository?: SparkRepository | undefined;
  decisionRepository?: DecisionRepository | undefined;
  friendshipRepository?: FriendshipRepository | undefined;
  blockRepository?: BlockRepository | undefined;
  conversationRepository?: ConversationRepository | undefined;
  messageRepository?: MessageRepository | undefined;
  reportRepository?: ReportRepository | undefined;
  roomRepository?: RoomRepository | undefined;
  realtimeHub?: RealtimeHub | undefined;
  presenceLeaseMs?: number | undefined;
  idleTimeoutMs?: number | undefined;
  idempotencyStore?: IdempotencyStore | undefined;
  clock?: Clock | undefined;
  idGenerator?: IdGenerator | undefined;
  isBlocked?: BlockChecker | undefined;
  evictFromRooms?: RoomBlockEvictor | undefined;
  onEvent?: DomainEventPublisher | undefined;
};

export type V1RouterServices = {
  auth: AuthService;
  profile: ProfileService;
  spark: SparkService;
  social: SocialService;
  chat: ChatService;
  rooms: RoomService;
};
