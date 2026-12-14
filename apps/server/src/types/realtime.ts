import type { RoomSignalKind, SignalTargetType } from "../schemas/realtime.schema.js";
import type { DomainEvent, IdGenerator, UserPresence } from "./domain.js";
import type {
  BlockRepository,
  CallRepository,
  ConversationRepository,
  FriendshipRepository,
  QueueRepository,
  RoomRepository,
  SparkRepository,
  UserRepository,
} from "./repositories.js";
import type { Clock } from "./runtime.js";
import type { EligibilityFailure } from "./services.js";

export type RealtimeTransport = {
  send(payload: string): void;
  close(code?: number, reason?: string): void;
};

export type OutboundRealtimeFrame =
  | {
      v: 1;
      type: "connected";
      userId: string;
      connectionId: string;
      leaseExpiresAt: string;
      serverTime: string;
    }
  | {
      v: 1;
      type: "pong";
      leaseExpiresAt: string;
      serverTime: string;
    }
  | {
      v: 1;
      type: "presence.updated";
      userId: string;
      online: boolean;
      updatedAt: string;
      expiresAt: string;
    }
  | {
      v: 1;
      type: "webrtc.offer";
      fromUserId: string;
      targetType: SignalTargetType;
      targetId: string;
      sdp: string;
      sentAt: string;
    }
  | {
      v: 1;
      type: "webrtc.answer";
      fromUserId: string;
      targetType: SignalTargetType;
      targetId: string;
      sdp: string;
      sentAt: string;
    }
  | {
      v: 1;
      type: "webrtc.ice";
      fromUserId: string;
      targetType: SignalTargetType;
      targetId: string;
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
      sentAt: string;
    }
  | {
      v: 1;
      type: "room.signal";
      roomId: string;
      fromUserId: string;
      kind: RoomSignalKind;
      sentAt: string;
    }
  | {
      v: 1;
      type: "call.chat";
      fromUserId: string;
      targetType: SignalTargetType;
      targetId: string;
      body: string;
      sentAt: string;
    }
  | {
      v: 1;
      type: "chat.typing";
      conversationId: string;
      fromUserId: string;
      sentAt: string;
    }
  | {
      v: 1;
      type: "domain.event";
      event: DomainEvent;
    }
  | {
      v: 1;
      type: "error";
      code: string;
      message: string;
    };

export type RealtimeRelay = {
  publish(userId: string, frame: OutboundRealtimeFrame): Promise<void>;
  close(): Promise<void>;
};

export type RegisterConnectionParams = {
  userId: string;
  transport: RealtimeTransport;
};

export type RegisterConnectionFailure = EligibilityFailure | "TOO_MANY_CONNECTIONS";

export type RegisterConnectionResult =
  | {
      ok: true;
      connectionId: string;
      leaseExpiresAt: string;
    }
  | {
      ok: false;
      reason: RegisterConnectionFailure;
    };

export type RealtimeHubDependencies = {
  users: UserRepository;
  queue: QueueRepository;
  sparks: SparkRepository;
  rooms: RoomRepository;
  calls?: CallRepository | undefined;
  conversations?: ConversationRepository | undefined;
  friendships: FriendshipRepository;
  blocks: BlockRepository;
  clock: Clock;
  idGenerator: IdGenerator;
  presenceLeaseMs?: number | undefined;
  idleTimeoutMs?: number | undefined;
};

export type RealtimeHub = {
  register(params: RegisterConnectionParams): Promise<RegisterConnectionResult>;
  handleInboundMessage(connectionId: string, rawText: string): Promise<void>;
  unregister(connectionId: string): Promise<void>;
  publishDomainEvent(event: DomainEvent): Promise<void>;
  sweepIdleConnections(): Promise<number>;
  getUsersPresence(userIds: readonly string[]): Promise<UserPresence[]>;
  activeConnectionCount(): number;
  attachRelay(relay: RealtimeRelay): void;
  deliverRelayedFrame(userId: string, payload: string): void;
  startSweepTimer(intervalMs?: number): void;
  stopSweepTimer(): void;
};
