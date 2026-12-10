import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMatchingHistoryRepository } from "../src/repositories/matching-history.js";
import { createRealtimeRepository } from "../src/repositories/realtime-data.js";
import { createSparkRepository } from "../src/repositories/sparks.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("matching history and cooldown persistence", () => {
  it("records an exit once and extends cooldown without allowing it to be shortened", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const history = createMatchingHistoryRepository(fixture.clients.firestore, fixture.now);

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await sparks.end(first, spark.id, randomUUID());
    await sparks.end(first, spark.id, randomUUID());
    expect((await history.listOwnExits(first, { limit: 10 })).items).toHaveLength(1);
    await history.extendCooldown(first, fixture.now() + 30_000, randomUUID());
    await history.extendCooldown(first, fixture.now() + 10_000, randomUUID());
    await expect(realtime.enqueue(first, "spark", randomUUID())).rejects.toMatchObject({
      code: "COOLDOWN",
    });
    fixture.clock.milliseconds += 31_000;
    await realtime.enqueue(first, "spark", randomUUID());
  });
});
