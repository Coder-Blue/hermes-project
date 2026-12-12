import {
  DEFAULT_IDLE_TIMEOUT_MS,
  DEFAULT_PRESENCE_LEASE_MS,
  computePresenceLease,
  isConnectionIdleOrExpired,
  isPresenceLeaseActive,
  resolveDomainEventRecipients,
} from "../domain/realtime.js";
import { getFriendPartnerId } from "../domain/social.js";
import { logger } from "../lib/logger.js";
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
  RealtimeTransport,
  RegisterConnectionParams,
  RegisterConnectionResult,
} from "../types/realtime.js";
import {
  type SignalRelayContext,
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
};

export function createRealtimeHub(deps: RealtimeHubDependencies): RealtimeHub {
  const leaseMs = deps.presenceLeaseMs ?? DEFAULT_PRESENCE_LEASE_MS;
  const idleTimeoutMs = deps.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  const connectionsById = new Map<string, ManagedConnection>();
  const connectionIdsByUser = new Map<string, Set<string>>();
  let sweepTimer: ReturnType<typeof setInterval> | null = null;

  function sendToUser(userId: string, frame: OutboundRealtimeFrame): void {
    const ids = connectionIdsByUser.get(userId);

    if (ids === undefined || ids.size === 0) {
      return;
    }

    for (const id of ids) {
      const conn = connectionsById.get(id);

      if (conn !== undefined) {
        sendFrame(conn.connectionId, conn.userId, conn.transport, frame);
      }
    }
  }

  const relayContext: SignalRelayContext = {
    sparks: deps.sparks,
    rooms: deps.rooms,
    blocks: deps.blocks,
    sendToUser,
  };

  async function notifyOnlineFriendsPresence(presence: UserPresence): Promise<void> {
    const friendships = await deps.friendships.listByUserId(presence.userId);

    for (const friendship of friendships) {
      const partnerId = getFriendPartnerId(friendship, presence.userId);

      if (partnerId === null) {
        continue;
      }

      const partnerSockets = connectionIdsByUser.get(partnerId);

      if (partnerSockets === undefined || partnerSockets.size === 0) {
        continue;
      }

      if (await deps.blocks.isBlocked(presence.userId, partnerId)) {
        continue;
      }

      sendToUser(partnerId, {
        v: REALTIME_PROTOCOL_VERSION,
        type: "presence.updated",
        userId: presence.userId,
        online: presence.online,
        updatedAt: presence.updatedAt,
        expiresAt: presence.expiresAt,
      });
    }
  }

  async function renewConnectionLease(conn: ManagedConnection, now: Date): Promise<UserPresence> {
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

    await deps.queue.setPresence(presence);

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

      await deps.queue.setPresence(offlinePresence);
      await notifyOnlineFriendsPresence(offlinePresence);
    }

    logger.info("ws.disconnected", {
      connectionId,
      userId: conn.userId,
      code: "WS_DISCONNECTED",
    });
  }

  return {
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

      const now = deps.clock();
      const connectionId = deps.idGenerator();
      const hadActiveConnections = (connectionIdsByUser.get(params.userId)?.size ?? 0) > 0;

      const conn: ManagedConnection = {
        connectionId,
        userId: params.userId,
        transport: params.transport,
        lastActivityMs: now.getTime(),
        leaseExpiresAtMs: now.getTime(),
        leaseExpiresAtIso: now.toISOString(),
      };

      const presence = await renewConnectionLease(conn, now);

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
      const presence = await renewConnectionLease(conn, now);
      const frame = parsed.frame;

      if (frame.type === "ping" || frame.type === "presence.heartbeat") {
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

      await relayPeerSignalFrame(relayContext, conn, frame, nowIso);
    },

    unregister,

    async publishDomainEvent(event: DomainEvent): Promise<void> {
      const recipients = resolveDomainEventRecipients(event);

      for (const recipientId of recipients) {
        sendToUser(recipientId, {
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
          message: "Ket noi da ngat do khong hoat dong.",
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
      const results: UserPresence[] = [];

      for (const userId of uniqueIds) {
        const stored = await deps.queue.getPresence(userId);
        const online = isPresenceLeaseActive(stored, nowMs);

        if (stored === null) {
          results.push({
            userId,
            online: false,
            updatedAt: nowIso,
            expiresAt: nowIso,
          });

          continue;
        }

        results.push({
          userId,
          online,
          updatedAt: stored.updatedAt,
          expiresAt: stored.expiresAt,
        });
      }

      return results;
    },

    activeConnectionCount(): number {
      return connectionsById.size;
    },

    startSweepTimer(intervalMs = Math.max(1_000, Math.floor(leaseMs / 2))): void {
      if (sweepTimer !== null) {
        return;
      }

      sweepTimer = setInterval(() => {
        this.sweepIdleConnections().catch((error) => {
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
}
