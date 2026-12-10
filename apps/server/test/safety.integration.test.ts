import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createChatRepository } from "../src/repositories/chat.js";
import { createReportRepository } from "../src/repositories/reports.js";
import { createRoomRepository } from "../src/repositories/rooms.js";
import { createRealtimeRepository, realtimeUserKey } from "../src/repositories/realtime-data.js";
import { createSafetyRepository } from "../src/repositories/safety.js";
import { createSparkRepository } from "../src/repositories/sparks.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("blocking and metadata reports", () => {
  it("returns durable stop effects even when Realtime Database cleanup is unavailable", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    const requestId = randomUUID();

    const offline = createSafetyRepository(
      fixture.clients.firestore,
      {
        ref() {
          throw new Error("private-provider-error");
        },
      },
      fixture.now,
    );

    const blocked = await offline.block(first, second, requestId);
    expect(blocked.effects.spark_ids).toContain(spark.id);
    expect(blocked.realtimeCleanupPending).toBe(true);

    const online = createSafetyRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    expect((await online.retryPendingCleanup(10)).completed).toBeGreaterThanOrEqual(1);
    expect((await online.block(first, second, requestId)).realtimeCleanupPending).toBe(false);
  });
  it("ends the active Spark and invalidates both queue entries in the block request", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);

    const safety = createSafetyRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await fixture.clients.database.ref().update({
      [`queue/${realtimeUserKey(first)}`]: { state: "waiting" },
      [`queue/${realtimeUserKey(second)}`]: { state: "waiting" },
    });
    const requestId = randomUUID();
    const blocked = await safety.block(first, second, requestId);
    expect(blocked.effects.spark_ids).toContain(spark.id);
    expect(
      (await fixture.clients.database.ref(`queue/${realtimeUserKey(first)}`).get()).exists(),
    ).toBe(false);
    expect((await fixture.accounts.requireEligible(second)).active_spark_id).toBeNull();
    expect((await safety.block(first, second, requestId)).replayed).toBe(true);
    await expect(sparks.create(second, first, randomUUID(), claim)).rejects.toMatchObject({
      code: "BLOCKED",
    });
    await safety.unblock(first, second, randomUUID());

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    await realtime.enqueue(second, "spark", randomUUID());
    await safety.block(first, second, requestId);
    expect(
      (await fixture.clients.database.ref(`queue/${realtimeUserKey(second)}`).get()).exists(),
    ).toBe(true);
    await expect(sparks.create(second, first, randomUUID(), claim)).rejects.toMatchObject({
      code: "PAIR_REPEATED",
    });
  });

  it("evicts a blocked room member and rejects their group chat access", async () => {
    const [first, second, third] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const rooms = createRoomRepository(fixture.clients.firestore, fixture.now);

    const safety = createSafetyRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const chat = createChatRepository(fixture.clients.firestore, fixture.now);
    const room = await rooms.create(first, randomUUID());
    await rooms.join(second, room.id, randomUUID());
    await rooms.join(third, room.id, randomUUID());
    await safety.block(first, second, randomUUID());
    expect((await rooms.get(first, room.id)).members).not.toContain(second);
    await expect(
      chat.send(second, { kind: "room", id: room.id }, "Tin nhắn", randomUUID()),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("accepts visible context reports after blocking and never accepts unrelated contexts", async () => {
    const [first, second, outsider] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);

    const safety = createSafetyRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const reports = createReportRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await safety.block(first, second, randomUUID());

    const input = {
      reported_id: second,
      context_kind: "spark",
      context_id: spark.id,
      category: "minor",
      description: "Nghi ngờ chưa đủ tuổi",
    } as const;

    const report = await reports.create(first, input, randomUUID());
    expect((await reports.listOwn(first, { limit: 10 })).items[0]?.id).toBe(report.id);
    expect((await reports.listOwn(first, { limit: 10 })).items[0]?.priority).toBe("high");
    await expect(reports.create(outsider, input, randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
