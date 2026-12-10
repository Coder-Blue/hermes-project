import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRealtimeRepository } from "../src/repositories/realtime-data.js";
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

describe("leased realtime data", () => {
  it("returns a matched transport id even when queue mirror cleanup is offline", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      {
        ref() {
          throw new Error("private-provider-error");
        },
      },
      fixture.now,
    );

    expect(await realtime.cancelQueue(first, claim.firstRequestId)).toMatchObject({
      outcome: "matched",
      matchedSparkId: spark.id,
      realtimeCleanupPending: true,
    });
    await sparks.end(first, spark.id, randomUUID());
  });
  it("rejects a match from a candidate whose queue was cancelled", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    await realtime.cancelQueue(second, claim.secondRequestId);
    await expect(sparks.create(first, second, randomUUID(), claim)).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
    await realtime.cancelQueue(first, claim.firstRequestId);
  });
  it("expires queue leases, ignores stale cancellations, and filters blocked candidates", async () => {
    const [first, second, third] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const safety = createSafetyRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const requestId = randomUUID();
    await realtime.enqueue(second, "spark", requestId);
    await realtime.cancelQueue(second, randomUUID());
    expect(
      (await realtime.candidates(first, "spark", 10)).items.map((entry) => entry.user_id),
    ).toContain(second);
    await safety.block(first, second, randomUUID());
    await realtime.enqueue(second, "spark", randomUUID());
    await realtime.enqueue(third, "spark", randomUUID());
    expect(
      (await realtime.candidates(first, "spark", 10)).items.map((entry) => entry.user_id),
    ).toEqual([third]);
    fixture.clock.milliseconds += 31_000;
    expect((await realtime.candidates(first, "spark", 10)).items).toHaveLength(0);
  });

  it("shows presence only to current friends and expires dead connections", async () => {
    const [first, second, outsider] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await sparks.end(first, spark.id, randomUUID());
    await sparks.decide(first, spark.id, "accept", randomUUID());
    await sparks.decide(second, spark.id, "accept", randomUUID());
    await realtime.heartbeat(second, randomUUID());
    expect((await realtime.presence(first, second)).isOnline).toBe(true);
    await expect(realtime.presence(outsider, second)).rejects.toMatchObject({ code: "FORBIDDEN" });
    fixture.clock.milliseconds += 31_000;
    expect((await realtime.presence(first, second)).isOnline).toBe(false);
  });
});
