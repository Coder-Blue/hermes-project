import { Redis } from "ioredis";
import * as v from "valibot";
import { logger } from "../lib/logger.js";
import type { RealtimeRelay } from "../types/realtime.js";

const CHANNEL = "hermes:realtime:v1";

const RelayEnvelopeSchema = v.object({
  userId: v.pipe(v.string(), v.minLength(1)),
  payload: v.pipe(v.string(), v.minLength(2)),
});

function parseRelayEnvelope(raw: string): v.InferOutput<typeof RelayEnvelopeSchema> | null {
  try {
    const parsed = v.safeParse(RelayEnvelopeSchema, JSON.parse(raw));

    return parsed.success ? parsed.output : null;
  } catch {
    return null;
  }
}

export function createRedisRealtimeRelay(
  url: string,
  onFrame: (userId: string, payload: string) => void,
): RealtimeRelay {
  const publisher = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
  const subscriber = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });

  publisher.on("error", (error) => {
    logger.error("ws.relay.redis.error", { code: "WS_RELAY_REDIS_ERROR", error });
  });
  subscriber.on("error", (error) => {
    logger.error("ws.relay.redis.error", { code: "WS_RELAY_REDIS_ERROR", error });
  });

  const ready = Promise.all([publisher.connect(), subscriber.connect()])
    .then(() => subscriber.subscribe(CHANNEL))
    .then(() => {
      logger.info("ws.relay.redis.ready", { channel: CHANNEL });
    })
    .catch((error) => {
      logger.error("ws.relay.redis.ready.failed", {
        code: "WS_RELAY_REDIS_READY_FAILED",
        error,
      });
    });

  subscriber.on("message", (_channel, raw) => {
    const envelope = parseRelayEnvelope(raw);

    if (envelope !== null) {
      onFrame(envelope.userId, envelope.payload);
    }
  });

  return {
    async publish(userId, frame): Promise<void> {
      await ready;
      await publisher.publish(CHANNEL, JSON.stringify({ userId, payload: JSON.stringify(frame) }));
    },

    async close(): Promise<void> {
      await Promise.allSettled([publisher.quit(), subscriber.quit()]);
    },
  };
}
