import { logger } from "../lib/logger.js";
import type { OutboundRealtimeFrame, RealtimeTransport } from "../types/realtime.js";

type DeliveryConnection = {
  connectionId: string;
  userId: string;
  transport: RealtimeTransport;
};

export type LocalFrameDelivery = {
  deliverFrame(userId: string, frame: OutboundRealtimeFrame): void;
  deliverPayload(userId: string, payload: string): void;
};

export function createLocalFrameDelivery<TConnection extends DeliveryConnection>(
  connectionsById: ReadonlyMap<string, TConnection>,
  connectionIdsByUser: ReadonlyMap<string, ReadonlySet<string>>,
): LocalFrameDelivery {
  function deliverPayload(userId: string, payload: string): void {
    const ids = connectionIdsByUser.get(userId);

    if (ids === undefined || ids.size === 0) {
      return;
    }

    for (const id of ids) {
      const conn = connectionsById.get(id);

      if (conn === undefined) {
        continue;
      }

      try {
        conn.transport.send(payload);
      } catch (error) {
        logger.warn("ws.send.failed", {
          connectionId: conn.connectionId,
          userId: conn.userId,
          code: "WS_SEND_FAILED",
          error,
        });
      }
    }
  }

  return {
    deliverFrame(userId, frame): void {
      deliverPayload(userId, JSON.stringify(frame));
    },
    deliverPayload,
  };
}
