import { createNodeWebSocket } from "@hono/node-ws";
import type { ServerType } from "@hono/node-server";
import { Hono } from "hono";
import * as v from "valibot";
import { type Clock, toUtcCalendarDate } from "./domain/age-gate.js";
import type { ConversationRecord } from "./domain/conversation.js";
import { type EnvSource, loadServerEnv } from "./lib/env.js";
import { type IdempotencyStore, createInMemoryIdempotencyStore } from "./lib/idempotency.js";
import {
  type AuthPrincipal,
  type TokenVerifier,
  createAuthMiddleware,
  createFirebaseTokenVerifier,
} from "./middleware/auth.js";
import { errorHandler } from "./middleware/error.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { type RealtimeHub, createRealtimeHub } from "./realtime/hub.js";
import {
  type ChatRepository,
  createFirestoreChatRepository,
  createInMemoryChatRepository,
} from "./repositories/chat-repository.js";
import { createFirebaseClients } from "./repositories/firebase.js";
import {
  type ProfileRepository,
  createFirestoreProfileRepository,
  createInMemoryProfileRepository,
} from "./repositories/profile-repository.js";
import {
  type QueueRepository,
  createInMemoryQueueRepository,
  createRtdbQueueRepository,
} from "./repositories/queue-repository.js";
import {
  type RoomRepository,
  createFirestoreRoomRepository,
  createInMemoryRoomRepository,
} from "./repositories/room-repository.js";
import {
  type SocialRepository,
  createFirestoreSocialRepository,
  createInMemorySocialRepository,
} from "./repositories/social-repository.js";
import {
  type SparkRepository,
  createFirestoreSparkRepository,
  createInMemorySparkRepository,
} from "./repositories/spark-repository.js";
import {
  type UserRepository,
  createFirestoreUserRepository,
  createInMemoryUserRepository,
} from "./repositories/user-repository.js";
import { createV1Router } from "./routes/v1.js";
import { createAuthService } from "./services/auth-service.js";
import { createCallService } from "./services/call-service.js";
import { createChatService } from "./services/chat-service.js";
import { createProfileService } from "./services/profile-service.js";
import { createRoomService } from "./services/room-service.js";
import { createSocialService } from "./services/social-service.js";
import { createSparkService } from "./services/spark-service.js";

export interface AppDependencies {
  readonly envSource?: EnvSource;
  readonly clock?: Clock;
  readonly tokenVerifier?: TokenVerifier | null;
  readonly userRepository?: UserRepository;
  readonly profileRepository?: ProfileRepository;
  readonly queueRepository?: QueueRepository;
  readonly sparkRepository?: SparkRepository;
  readonly socialRepository?: SocialRepository;
  readonly chatRepository?: ChatRepository;
  readonly roomRepository?: RoomRepository;
  readonly idempotencyStore?: IdempotencyStore;
}

export interface ServerBundle {
  readonly app: Hono;
  readonly hub: RealtimeHub;
  readonly injectWebSocket: (server: ServerType) => void;
}

function createSystemClock(): Clock {
  return {
    nowIso(): string {
      return new Date().toISOString();
    },
    todayUtc() {
      return toUtcCalendarDate(new Date());
    },
  };
}

const AuthPrincipalSchema = v.object({
  uid: v.string(),
  email: v.nullable(v.string()),
  phoneNumber: v.nullable(v.string()),
  signInProvider: v.string(),
});

const welcomeStrings = [
  "Hello Hono!",
  "To learn more about Hono on Vercel, visit https://vercel.com/docs/frameworks/backend/hono",
];

/**
 * Builds the Hono application, RealtimeHub, and Node WebSocket injector.
 */
export function createServerBundle(deps: AppDependencies = {}): ServerBundle {
  const env = loadServerEnv(deps.envSource ?? process.env);

  const firebase =
    deps.tokenVerifier === undefined ||
    deps.userRepository === undefined ||
    deps.profileRepository === undefined
      ? createFirebaseClients(env)
      : null;

  const tokenVerifier =
    deps.tokenVerifier !== undefined
      ? deps.tokenVerifier
      : firebase !== null
        ? createFirebaseTokenVerifier(firebase.auth)
        : null;

  const sharedConversations = new Map<string, ConversationRecord>();

  const userRepository =
    deps.userRepository ??
    (firebase !== null
      ? createFirestoreUserRepository(firebase.firestore)
      : createInMemoryUserRepository());

  const profileRepository =
    deps.profileRepository ??
    (firebase !== null
      ? createFirestoreProfileRepository(firebase.firestore)
      : createInMemoryProfileRepository());

  const queueRepository =
    deps.queueRepository ??
    (firebase !== null && firebase.database !== null
      ? createRtdbQueueRepository(firebase.database)
      : createInMemoryQueueRepository());

  const sparkRepository =
    deps.sparkRepository ??
    (firebase !== null
      ? createFirestoreSparkRepository(firebase.firestore)
      : createInMemorySparkRepository());

  const socialRepository =
    deps.socialRepository ??
    (firebase !== null
      ? createFirestoreSocialRepository(firebase.firestore)
      : createInMemorySocialRepository(sharedConversations));

  const chatRepository =
    deps.chatRepository ??
    (firebase !== null
      ? createFirestoreChatRepository(firebase.firestore)
      : createInMemoryChatRepository(sharedConversations));

  const roomRepository =
    deps.roomRepository ??
    (firebase !== null
      ? createFirestoreRoomRepository(firebase.firestore)
      : createInMemoryRoomRepository());

  const idempotency = deps.idempotencyStore ?? createInMemoryIdempotencyStore();

  const clock = deps.clock ?? createSystemClock();

  const hub = createRealtimeHub({
    sparks: sparkRepository,
    rooms: roomRepository,
    queue: queueRepository,
    clock,
  });

  const authService = createAuthService(userRepository, profileRepository, clock);

  const profileService = createProfileService(userRepository, profileRepository, clock);

  const sparkService = createSparkService({
    users: userRepository,
    profiles: profileRepository,
    queue: queueRepository,
    sparks: sparkRepository,
    social: socialRepository,
    hub,
    idempotency,
    clock,
  });

  const socialService = createSocialService({
    social: socialRepository,
    profiles: profileRepository,
    queue: queueRepository,
    sparks: sparkRepository,
    rooms: roomRepository,
    hub,
    idempotency,
    clock,
  });

  const chatService = createChatService({
    chat: chatRepository,
    social: socialRepository,
    hub,
    idempotency,
    clock,
  });

  const roomService = createRoomService({
    users: userRepository,
    rooms: roomRepository,
    social: socialRepository,
    hub,
    clock,
  });

  const callService = createCallService({
    rooms: roomRepository,
    social: socialRepository,
    hub,
    idempotency,
    clock,
  });

  const app = new Hono();
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app });
  const wsAuth = createAuthMiddleware(tokenVerifier);

  app.use("*", requestIdMiddleware);
  app.onError(errorHandler);

  app.get("/", (c) => {
    return c.text(welcomeStrings.join("\n\n"));
  });

  app.get("/health", (c) => {
    return c.json({ status: "ok", service: "hermes-server" });
  });

  app.get(
    "/ws",
    wsAuth,
    upgradeWebSocket((c) => {
      const parsedPrincipal = v.safeParse(AuthPrincipalSchema, c.get("auth"));

      const principal: AuthPrincipal | undefined = parsedPrincipal.success
        ? parsedPrincipal.output
        : undefined;

      return {
        onOpen(_event, ws) {
          if (principal !== undefined) {
            void hub.register(principal.uid, ws);
          }
        },
        onMessage(event) {
          if (principal === undefined) {
            return;
          }

          const parsed = v.safeParse(v.string(), event.data);

          if (parsed.success) {
            void hub.handleInboundMessage(principal.uid, parsed.output);
          }
        },
        onClose(_event, ws) {
          if (principal !== undefined) {
            void hub.unregister(principal.uid, ws);
          }
        },
      };
    }),
  );

  app.route(
    "/api/v1",
    createV1Router({
      tokenVerifier,
      authService,
      profileService,
      sparkService,
      socialService,
      chatService,
      roomService,
      callService,
    }),
  );

  return { app, hub, injectWebSocket };
}

/**
 * Convenience factory returning only the Hono app (used by tests).
 */
export function createApp(deps: AppDependencies = {}): Hono {
  return createServerBundle(deps).app;
}
