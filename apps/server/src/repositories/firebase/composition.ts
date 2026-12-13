import type { App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";
import { getFirestore } from "firebase-admin/firestore";
import type { TokenVerifier } from "../../domain/auth.js";
import { type Clock, systemClock } from "../../lib/clock.js";
import { appError } from "../../lib/app-error.js";
import type { EnvSource } from "../../lib/env.js";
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
} from "../../types/repositories.js";
import type { ReadinessProbe } from "../../types/runtime.js";
import { createFirebaseAuthApp } from "./auth-app.js";
import { createFirebaseTokenVerifier } from "./auth-verifier.js";
import { createFirestoreBlockRepository } from "./block-repository.js";
import { createFirestoreCallRepository } from "./call-repository.js";
import { createFirestoreConversationRepository } from "./conversation-repository.js";
import { createFirestoreDecisionRepository } from "./decision-repository.js";
import { createFirestoreFriendshipRepository } from "./friendship-repository.js";
import { createFirestoreMessageRepository } from "./message-repository.js";
import { createFirestoreProfileRepository } from "./profile-repository.js";
import { createRealtimeQueueRepository } from "./queue-repository.js";
import { createFirestoreReportRepository } from "./report-repository.js";
import { createFirestoreRoomRepository } from "./room-repository.js";
import { createFirestoreSparkRepository } from "./spark-repository.js";
import { createFirestoreUserRepository } from "./user-repository.js";

export type FirebaseRepositories = {
  users: UserRepository;
  profiles: ProfileRepository;
  queue: QueueRepository;
  sparks: SparkRepository;
  decisions: DecisionRepository;
  friendships: FriendshipRepository;
  blocks: BlockRepository;
  conversations: ConversationRepository;
  messages: MessageRepository;
  reports: ReportRepository;
  rooms: RoomRepository;
  calls: CallRepository;
};

export type FirebaseRuntimeOptions = {
  decisionWindowSeconds: number;
  clock?: Clock | undefined;
};

export type FirebaseRuntime = {
  app: App;
  tokenVerifier: TokenVerifier;
  repositories: FirebaseRepositories;
  readinessProbe: ReadinessProbe;
};

export function createFirebaseRuntimeFromEnv(
  source: EnvSource,
  options: FirebaseRuntimeOptions,
): FirebaseRuntime {
  return createFirebaseRuntime(createFirebaseAuthApp(source), options);
}

export function createFirebaseRuntime(app: App, options: FirebaseRuntimeOptions): FirebaseRuntime {
  const clock = options.clock ?? systemClock;

  try {
    const auth = getAuth(app);
    const firestore = getFirestore(app);
    const database = getDatabase(app);

    return {
      app,
      tokenVerifier: createFirebaseTokenVerifier(auth),
      repositories: {
        users: createFirestoreUserRepository(firestore),
        profiles: createFirestoreProfileRepository(firestore),
        queue: createRealtimeQueueRepository(database, { clock }),
        sparks: createFirestoreSparkRepository(firestore, {
          decisionWindowSeconds: options.decisionWindowSeconds,
        }),
        decisions: createFirestoreDecisionRepository(firestore),
        friendships: createFirestoreFriendshipRepository(firestore),
        blocks: createFirestoreBlockRepository(firestore),
        conversations: createFirestoreConversationRepository(firestore),
        messages: createFirestoreMessageRepository(firestore),
        reports: createFirestoreReportRepository(firestore),
        rooms: createFirestoreRoomRepository(firestore),
        calls: createFirestoreCallRepository(firestore),
      },
      readinessProbe: async () => ({
        auth: app.options.projectId !== undefined,
        firestore: app.options.projectId !== undefined,
        database: app.options.databaseURL !== undefined,
      }),
    };
  } catch {
    throw appError(503, "PERSISTENCE_UNAVAILABLE", "Không thể kết nối kho dữ liệu Firebase.");
  }
}
