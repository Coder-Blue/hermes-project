import { isLiveSpark } from "./matching.js";
import { isActiveRoomParticipant } from "./room.js";
import type {
  ConversationRecord,
  DirectCallRecord,
  DomainEvent,
  SparkSession,
  UserPresence,
} from "../types/domain.js";
import type { RoomWithParticipants } from "../types/repositories.js";

export const DEFAULT_PRESENCE_LEASE_MS = 30_000;
export const DEFAULT_IDLE_TIMEOUT_MS = 45_000;
export const MAX_CONNECTIONS_PER_USER = 5;

export type PresenceLeaseWindow = {
  updatedAt: string;
  expiresAt: string;
  expiresAtMs: number;
};

export type ConnectionExpirationInput = {
  lastActivityMs: number;
  leaseExpiresAtMs: number;
  nowMs: number;
  idleTimeoutMs: number;
};

export type SparkSignalAuthInput = {
  spark: SparkSession | null;
  senderId: string;
  toUserId: string;
};

export type RoomPeerSignalAuthInput = {
  room: RoomWithParticipants | null;
  senderId: string;
  toUserId: string;
};

export type CallSignalAuthInput = {
  call: DirectCallRecord | null;
  senderId: string;
  toUserId: string;
};

export type RoomBroadcastSignalAuthInput = {
  room: RoomWithParticipants | null;
  senderId: string;
  toUserId?: string | undefined;
};

export type SignalAuthorizationResult =
  | { ok: true }
  | {
      ok: false;
      code:
        | "SPARK_NOT_FOUND"
        | "SPARK_NOT_ACTIVE"
        | "NOT_SPARK_PARTICIPANT"
        | "ROOM_NOT_FOUND"
        | "ROOM_ENDED"
        | "NOT_ROOM_PARTICIPANT"
        | "CALL_NOT_FOUND"
        | "CALL_NOT_ACTIVE"
        | "NOT_CALL_PARTICIPANT";
    };

export type RoomBroadcastAuthorizationResult =
  | { ok: true; recipientIds: string[] }
  | {
      ok: false;
      code: "CANNOT_SIGNAL_SELF" | "ROOM_NOT_FOUND" | "ROOM_ENDED" | "NOT_ROOM_PARTICIPANT";
    };

export type ConversationTypingAuthInput = {
  conversation: ConversationRecord | null;
  senderId: string;
};

export type ConversationTypingAuthorizationResult =
  | { ok: true; recipientId: string }
  | { ok: false; code: "CONVERSATION_NOT_FOUND" | "NOT_CONVERSATION_MEMBER" };

export function authorizeConversationTyping(
  input: ConversationTypingAuthInput,
): ConversationTypingAuthorizationResult {
  const { conversation, senderId } = input;

  if (conversation === null) {
    return { ok: false, code: "CONVERSATION_NOT_FOUND" };
  }

  if (conversation.userLow === senderId) {
    return { ok: true, recipientId: conversation.userHigh };
  }

  if (conversation.userHigh === senderId) {
    return { ok: true, recipientId: conversation.userLow };
  }

  return { ok: false, code: "NOT_CONVERSATION_MEMBER" };
}

export function computePresenceLease(now: Date, leaseMs: number): PresenceLeaseWindow {
  const safeLeaseMs = Math.max(1_000, leaseMs);
  const nowMs = now.getTime();
  const expiresAtMs = nowMs + safeLeaseMs;

  return {
    updatedAt: now.toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
  };
}

export function isPresenceLeaseActive(presence: UserPresence | null, nowMs: number): boolean {
  if (presence === null || !presence.online) {
    return false;
  }

  const expiresAtMs = Date.parse(presence.expiresAt);

  if (Number.isNaN(expiresAtMs)) {
    return false;
  }

  return expiresAtMs > nowMs;
}

export function isConnectionIdleOrExpired(input: ConnectionExpirationInput): boolean {
  const idleElapsedMs = input.nowMs - input.lastActivityMs;

  if (idleElapsedMs >= input.idleTimeoutMs) {
    return true;
  }

  return input.nowMs >= input.leaseExpiresAtMs;
}

export function authorizeSparkSignal(input: SparkSignalAuthInput): SignalAuthorizationResult {
  const { spark, senderId, toUserId } = input;

  if (spark === null) {
    return { ok: false, code: "SPARK_NOT_FOUND" };
  }

  if (!isLiveSpark(spark)) {
    return { ok: false, code: "SPARK_NOT_ACTIVE" };
  }

  const isMatchedPair =
    (spark.userA === senderId && spark.userB === toUserId) ||
    (spark.userA === toUserId && spark.userB === senderId);

  if (!isMatchedPair) {
    return { ok: false, code: "NOT_SPARK_PARTICIPANT" };
  }

  return { ok: true };
}

export function authorizeCallSignal(input: CallSignalAuthInput): SignalAuthorizationResult {
  const { call, senderId, toUserId } = input;

  if (call === null) {
    return { ok: false, code: "CALL_NOT_FOUND" };
  }

  if (call.state !== "accepted") {
    return { ok: false, code: "CALL_NOT_ACTIVE" };
  }

  const isCallPair =
    (call.callerId === senderId && call.calleeId === toUserId) ||
    (call.callerId === toUserId && call.calleeId === senderId);

  if (!isCallPair) {
    return { ok: false, code: "NOT_CALL_PARTICIPANT" };
  }

  return { ok: true };
}

export function authorizeRoomPeerSignal(input: RoomPeerSignalAuthInput): SignalAuthorizationResult {
  const { room, senderId, toUserId } = input;

  if (room === null) {
    return { ok: false, code: "ROOM_NOT_FOUND" };
  }

  if (room.room.state === "ended") {
    return { ok: false, code: "ROOM_ENDED" };
  }

  let senderActive = false;
  let targetActive = false;

  for (const participant of room.participants) {
    if (!isActiveRoomParticipant(participant)) {
      continue;
    }

    if (participant.userId === senderId) {
      senderActive = true;
    }

    if (participant.userId === toUserId) {
      targetActive = true;
    }
  }

  if (!senderActive || !targetActive) {
    return { ok: false, code: "NOT_ROOM_PARTICIPANT" };
  }

  return { ok: true };
}

export function authorizeRoomBroadcastSignal(
  input: RoomBroadcastSignalAuthInput,
): RoomBroadcastAuthorizationResult {
  const { room, senderId, toUserId } = input;

  if (room === null) {
    return { ok: false, code: "ROOM_NOT_FOUND" };
  }

  if (room.room.state === "ended") {
    return { ok: false, code: "ROOM_ENDED" };
  }

  let senderActive = false;
  const otherActiveIds: string[] = [];

  for (const participant of room.participants) {
    if (!isActiveRoomParticipant(participant)) {
      continue;
    }

    if (participant.userId === senderId) {
      senderActive = true;

      continue;
    }

    otherActiveIds.push(participant.userId);
  }

  if (!senderActive) {
    return { ok: false, code: "NOT_ROOM_PARTICIPANT" };
  }

  if (toUserId !== undefined) {
    if (toUserId === senderId) {
      return { ok: false, code: "CANNOT_SIGNAL_SELF" };
    }

    if (!otherActiveIds.includes(toUserId)) {
      return { ok: false, code: "NOT_ROOM_PARTICIPANT" };
    }

    return { ok: true, recipientIds: [toUserId] };
  }

  return { ok: true, recipientIds: otherActiveIds };
}

export function resolveDomainEventRecipients(event: DomainEvent): string[] {
  switch (event.type) {
    case "friendship.created":
      return [...event.userIds];
    case "friend.removed":
      return [...event.userIds];
    case "chat.message.sent":
      return [event.recipientId];
    case "chat.delivered":
      return [event.deliveredTo];
    case "chat.read":
      return [event.readBy];
    case "room.participant.joined":
      return [...event.recipientIds];
    case "room.participant.left":
      return [...event.recipientIds];
    case "room.ended":
      return [...event.recipientIds];
    case "call.invited":
      return [...event.recipientIds];
    case "call.accepted":
      return [...event.recipientIds];
    case "call.declined":
      return [...event.recipientIds];
    case "call.missed":
      return [...event.recipientIds];
    case "call.ended":
      return [...event.recipientIds];
    case "spark.ended":
      return [...event.recipientIds];
    default: {
      const exhaustive: never = event;
      throw new Error(`Unhandled domain event: ${String(exhaustive)}`);
    }
  }
}
