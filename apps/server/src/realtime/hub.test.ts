import { describe, expect, it } from "vitest";
import type { Clock } from "../domain/age-gate.js";
import { createMatchedSpark } from "../domain/spark-state.js";
import { createInMemoryQueueRepository } from "../repositories/queue-repository.js";
import { createInMemoryRoomRepository } from "../repositories/room-repository.js";
import { createInMemorySparkRepository } from "../repositories/spark-repository.js";
import { createRealtimeHub } from "./hub.js";

describe("realtime hub", () => {
  it("relays authorized webrtc offer and rejects unauthorized sender", async () => {
    const clock: Clock = {
      nowIso: () => "2026-12-10T08:00:00.000Z",
      todayUtc: () => ({ year: 2026, month: 12, day: 10 }),
    };

    const sparks = createInMemorySparkRepository();
    const rooms = createInMemoryRoomRepository();
    const queue = createInMemoryQueueRepository();
    const hub = createRealtimeHub({ sparks, rooms, queue, clock });

    await sparks.save(
      createMatchedSpark("spark-1", "alice", "bob", false, "2026-12-10T08:00:00.000Z"),
    );

    const aliceMessages: string[] = [];
    const bobMessages: string[] = [];
    const malloryMessages: string[] = [];

    await hub.register("alice", { send: (msg) => aliceMessages.push(msg) });
    await hub.register("bob", { send: (msg) => bobMessages.push(msg) });
    await hub.register("mallory", { send: (msg) => malloryMessages.push(msg) });

    await hub.handleInboundMessage(
      "alice",
      JSON.stringify({
        version: 1,
        type: "webrtc.offer",
        sessionType: "spark",
        sessionId: "spark-1",
        sdp: "v=0...",
      }),
    );

    expect(bobMessages).toHaveLength(1);
    expect(JSON.parse(bobMessages[0] ?? "{}")).toMatchObject({
      type: "webrtc.offer",
      fromUserId: "alice",
      sessionId: "spark-1",
    });

    await hub.handleInboundMessage(
      "mallory",
      JSON.stringify({
        version: 1,
        type: "webrtc.offer",
        sessionType: "spark",
        sessionId: "spark-1",
        sdp: "v=0...",
      }),
    );

    expect(malloryMessages).toHaveLength(1);
    expect(JSON.parse(malloryMessages[0] ?? "{}")).toMatchObject({
      type: "error",
      code: "SESSION_FORBIDDEN",
    });
    expect(aliceMessages).toHaveLength(0);
  });
});
