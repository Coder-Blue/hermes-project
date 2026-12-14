import {
  DEFAULT_IDLE_TIMEOUT_MS,
  DEFAULT_PRESENCE_LEASE_MS,
  MAX_CONNECTIONS_PER_USER,
  computePresenceLease,
  isConnectionIdleOrExpired,
  isPresenceLeaseActive,
  resolveDomainEventRecipients,
} from "../domain/realtime.js";
import { getFriendPartnerId } from "../domain/social.js";
import { logger } from "../lib/logger.js";
import { createLocalFrameDelivery } from "./local-delivery.js";
import {
  REALTIME_PROTOCOL_VERSION,
  parseInboundRealtimeFrame,
} from "../schemas/realtime.schema.js";
import { resolveEligibleUser } from "../services/eligibility.js";
import type { DomainEvent, UserPresence } from "../types/domain.js";
import type {
  OutboundRealtimeFrame,
  RealtimeHub,
  RealtimeHubDependencies,
  RealtimeRelay,
  RealtimeTransport,
  RegisterConnectionParams,
  RegisterConnectionResult,
} from "../types/realtime.js";
import {
  type SignalRelayContext,
  relayCallChatFrame,
  relayChatTypingFrame,
  relayPeerSignalFrame,
  relayRoomSignalFrame,
  sendFrame,
  signalErrorMessage,
} from "./signaling.js";

export type {
  OutboundRealtimeFrame,
  RealtimeHub,
  RealtimeHubDependencies,
  RealtimeTransport,
  RegisterConnectionParams,
  RegisterConnectionResult,
};

type ManagedConnection = {
  connectionId: string;
  userId: string;
  transport: RealtimeTransport;
  lastActivityMs: number;
  leaseExpiresAtMs: number;
  leaseExpiresAtIso: string;
  lastPresencePersistedMs: number;
};

export function createRealtimeHub(deps: RealtimeHubDependencies): RealtimeHub {
  const leaseMs = deps.presenceLeaseMs ?? DEFAULT_PRESENCE_LEASE_MS;
  const idleTimeoutMs = deps.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  const connectionsById = new Map<string, ManagedConnection>();
  const connectionIdsByUser = new Map<string, Set<string>>();
  let sweepTimer: ReturnType<typeof setInterval> | null = null;
  let relay: RealtimeRelay | null = null;
  const localDelivery = createLocalFrameDelivery(connectionsById, connectionIdsByUser);

  function deliverLocal(userId: string, frame: OutboundRealtimeFrame): void {
    localDelivery.deliverFrame(userId, frame);
  }

  function deliverLocalPayload(userId: string, payload: string): void {
    localDelivery.deliverPayload(userId, payload);
  }

  async function sendToUser(userId: string, frame: OutboundRealtimeFrame): Promise<void> {
    if (relay !== null) {
      try {
        await relay.publish(userId, frame);

        return;
      } catch (error) {
        logger.error("ws.relay.publish.failed", {
          userId,
          code: "WS_RELAY_PUBLISH_FAILED",
          error,
        });
      }
    }

    deliverLocal(userId, frame);
  }

  const relayContext: SignalRelayContext = {
    sparks: deps.sparks,
    rooms: deps.rooms,
    calls: deps.calls,
    conversations: deps.conversations,
    blocks: deps.blocks,
    sendToUser,
  };

  async function notifyOnlineFriendsPresence(presence: UserPresence): Promise<void> {
    try {
      await deliverPresenceToFriends(presence);
    } catch (error) {
      logger.warn("ws.presence.notify.failed", {
        userId: presence.userId,
        code: "PRESENCE_NOTIFY_FAILED",
        error,
      });
    }
  }

  async function deliverPresenceToFriends(presence: UserPresence): Promise<void> {
    const friendships = await deps.friendships.listByUserId(presence.userId);
    const connectedPartnerIds: string[] = [];
    const nowMs = deps.clock().getTime();

    for (const friendship of friendships) {
      const partnerId = getFriendPartnerId(friendship, presence.userId);

      if (partnerId === null) {
        continue;
      }

      const partnerPresence = await deps.queue.getPresence(partnerId);

      if (isPresenceLeaseActive(partnerPresence, nowMs)) {
        connectedPartnerIds.push(partnerId);
      }
    }

    const blocked = await Promise.all(
      connectedPartnerIds.map((partnerId) => deps.blocks.isBlocked(presence.userId, partnerId)),
    );

    for (const [index, partnerId] of connectedPartnerIds.entries()) {
      if (blocked[index] === true) {
        continue;
      }

      await sendToUser(partnerId, {
        v: REALTIME_PROTOCOL_VERSION,
        type: "presence.updated",
        userId: presence.userId,
        online: presence.online,
        updatedAt: presence.updatedAt,
        expiresAt: presence.expiresAt,
      });
    }
  }

  async function renewConnectionLease(
    conn: ManagedConnection,
    now: Date,
    forcePersist: boolean,
  ): Promise<UserPresence> {
    const lease = computePresenceLease(now, leaseMs);
    conn.lastActivityMs = now.getTime();
    conn.leaseExpiresAtMs = lease.expiresAtMs;
    conn.leaseExpiresAtIso = lease.expiresAt;

    const presence: UserPresence = {
      userId: conn.userId,
      online: true,
      updatedAt: lease.updatedAt,
      expiresAt: lease.expiresAt,
    };

    // Signal bursts extend the in-memory lease; heartbeats always persist to storage.
    const isPersistDue = now.getTime() - conn.lastPresencePersistedMs >= leaseMs / 2;

    if (forcePersist || isPersistDue) {
      conn.lastPresencePersistedMs = now.getTime();
      await deps.queue.setPresence(presence);
    }

    return presence;
  }

  async function unregister(connectionId: string): Promise<void> {
    const conn = connectionsById.get(connectionId);

    if (conn === undefined) {
      return;
    }

    connectionsById.delete(connectionId);

    const userSockets = connectionIdsByUser.get(conn.userId);

    if (userSockets !== undefined) {
      userSockets.delete(connectionId);

      if (userSockets.size === 0) {
        connectionIdsByUser.delete(conn.userId);
      }
    }

    const remainingCount = connectionIdsByUser.get(conn.userId)?.size ?? 0;

    if (remainingCount === 0) {
      const nowIso = deps.clock().toISOString();

      const offlinePresence: UserPresence = {
        userId: conn.userId,
        online: false,
        updatedAt: nowIso,
        expiresAt: nowIso,
      };

      try {
        await deps.queue.setPresence(offlinePresence);
      } catch (error) {
        logger.warn("ws.presence.offline.failed", {
          userId: conn.userId,
          code: "PRESENCE_OFFLINE_FAILED",
          error,
        });
      }

      await notifyOnlineFriendsPresence(offlinePresence);
    }

    logger.info("ws.disconnected", {
      connectionId,
      userId: conn.userId,
      code: "WS_DISCONNECTED",
    });
  }

  const hub: RealtimeHub = {
    async register(params: RegisterConnectionParams): Promise<RegisterConnectionResult> {
      const failure = await resolveEligibleUser(deps.users, params.userId);

      if (failure !== null) {
        sendFrame("unregistered", params.userId, params.transport, {
          v: REALTIME_PROTOCOL_VERSION,
          type: "error",
          code: failure,
          message: signalErrorMessage(failure),
        });

        params.transport.close(1008, failure);

        return { ok: false, reason: failure };
      }

      const existingCount = connectionIdsByUser.get(params.userId)?.size ?? 0;

      if (existingCount >= MAX_CONNECTIONS_PER_USER) {
        sendFrame("overflow", params.userId, params.transport, {
          v: REALTIME_PROTOCOL_VERSION,
          type: "error",
          code: "TOO_MANY_CONNECTIONS",
          message: signalErrorMessage("TOO_MANY_CONNECTIONS"),
        });

        params.transport.close(1008, "TOO_MANY_CONNECTIONS");

        logger.warn("ws.connection.rejected", {
          userId: params.userId,
          code: "TOO_MANY_CONNECTIONS",
        });

        return { ok: false, reason: "TOO_MANY_CONNECTIONS" };
      }

      const now = deps.clock();
      const connectionId = deps.idGenerator();
      const hadActiveConnections = existingCount > 0;

      const conn: ManagedConnection = {
        connectionId,
        userId: params.userId,
        transport: params.transport,
        lastActivityMs: now.getTime(),
        leaseExpiresAtMs: now.getTime(),
        leaseExpiresAtIso: now.toISOString(),
        lastPresencePersistedMs: now.getTime(),
      };

      const presence = await renewConnectionLease(conn, now, true);

      connectionsById.set(connectionId, conn);

      let userSockets = connectionIdsByUser.get(params.userId);

      if (userSockets === undefined) {
        userSockets = new Set<string>();
        connectionIdsByUser.set(params.userId, userSockets);
      }

      userSockets.add(connectionId);

      sendFrame(connectionId, params.userId, params.transport, {
        v: REALTIME_PROTOCOL_VERSION,
        type: "connected",
        userId: params.userId,
        connectionId,
        leaseExpiresAt: presence.expiresAt,
        serverTime: presence.updatedAt,
      });

      if (!hadActiveConnections) {
        await notifyOnlineFriendsPresence(presence);
      }

      logger.info("ws.connected", {
        connectionId,
        userId: params.userId,
        code: "WS_CONNECTED",
      });

      return {
        ok: true,
        connectionId,
        leaseExpiresAt: presence.expiresAt,
      };
    },

    async handleInboundMessage(connectionId: string, rawText: string): Promise<void> {
      const conn = connectionsById.get(connectionId);

      if (conn === undefined) {
        return;
      }

      const parsed = parseInboundRealtimeFrame(rawText);

      if (!parsed.ok) {
        logger.warn("ws.frame.invalid", {
          connectionId,
          userId: conn.userId,
          code: parsed.code,
        });

        sendFrame(connectionId, conn.userId, conn.transport, {
          v: REALTIME_PROTOCOL_VERSION,
          type: "error",
          code: parsed.code,
          message: parsed.message,
        });

        return;
      }

      const now = deps.clock();
      const nowIso = now.toISOString();
      const frame = parsed.frame;
      const isHeartbeat = frame.type === "ping" || frame.type === "presence.heartbeat";
      const presence = await renewConnectionLease(conn, now, isHeartbeat);

      if (isHeartbeat) {
        sendFrame(connectionId, conn.userId, conn.transport, {
          v: REALTIME_PROTOCOL_VERSION,
          type: "pong",
          leaseExpiresAt: presence.expiresAt,
          serverTime: nowIso,
        });

        return;
      }

      if (frame.type === "room.signal") {
        await relayRoomSignalFrame(relayContext, conn, frame, nowIso);

        return;
      }

      if (frame.type === "call.chat") {
        await relayCallChatFrame(relayContext, conn, frame, nowIso);

        return;
      }

      if (frame.type === "chat.typing") {
        await relayChatTypingFrame(relayContext, conn, frame, nowIso);

        return;
      }

      await relayPeerSignalFrame(relayContext, conn, frame, nowIso);
    },

    unregister,

    async publishDomainEvent(event: DomainEvent): Promise<void> {
      const recipients = resolveDomainEventRecipients(event);

      for (const recipientId of recipients) {
        await sendToUser(recipientId, {
          v: REALTIME_PROTOCOL_VERSION,
          type: "domain.event",
          event,
        });
      }
    },

    async sweepIdleConnections(): Promise<number> {
      const nowMs = deps.clock().getTime();
      const snapshot = [...connectionsById.values()];
      let sweptCount = 0;

      for (const conn of snapshot) {
        const expired = isConnectionIdleOrExpired({
          lastActivityMs: conn.lastActivityMs,
          leaseExpiresAtMs: conn.leaseExpiresAtMs,
          nowMs,
          idleTimeoutMs,
        });

        if (!expired) {
          continue;
        }

        sweptCount += 1;

        sendFrame(conn.connectionId, conn.userId, conn.transport, {
          v: REALTIME_PROTOCOL_VERSION,
          type: "error",
          code: "IDLE_TIMEOUT",
          message: "Kết nối đã ngắt do không hoạt động.",
        });

        conn.transport.close(4000, "IDLE_TIMEOUT");
        await unregister(conn.connectionId);
      }

      return sweptCount;
    },

    async getUsersPresence(userIds: readonly string[]): Promise<UserPresence[]> {
      const now = deps.clock();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();
      const uniqueIds = [...new Set(userIds)];

      return await Promise.all(
        uniqueIds.map(async (userId) => {
          const stored = await deps.queue.getPresence(userId);

          if (stored === null) {
            return {
              userId,
              online: false,
              updatedAt: nowIso,
              expiresAt: nowIso,
            };
          }

          return {
            userId,
            online: isPresenceLeaseActive(stored, nowMs),
            updatedAt: stored.updatedAt,
            expiresAt: stored.expiresAt,
          };
        }),
      );
    },

    activeConnectionCount(): number {
      return connectionsById.size;
    },

    attachRelay(nextRelay: RealtimeRelay): void {
      relay = nextRelay;
    },

    deliverRelayedFrame(userId: string, payload: string): void {
      deliverLocalPayload(userId, payload);
    },

    startSweepTimer(intervalMs = Math.max(1_000, Math.floor(leaseMs / 2))): void {
      if (sweepTimer !== null) {
        return;
      }

      sweepTimer = setInterval(() => {
        hub.sweepIdleConnections().catch((error) => {
          logger.error("ws.sweep.failed", {
            code: "WS_SWEEP_FAILED",
            error,
          });
        });
      }, intervalMs);

      sweepTimer.unref();
    },

    stopSweepTimer(): void {
      if (sweepTimer !== null) {
        clearInterval(sweepTimer);
        sweepTimer = null;
      }
    },
  };

  return hub;
}
