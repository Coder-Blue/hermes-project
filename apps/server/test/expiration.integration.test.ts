import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSparkRepository } from "../src/repositories/sparks.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("durable session expiry", () => {
  it("expires a Spark at its deadline and releases both user pointers", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    fixture.clock.milliseconds += 121_000;
    expect((await sparks.get(first, spark.id)).state).toBe("ended");
    expect((await fixture.accounts.requireEligible(second)).active_spark_id).toBeNull();
    await expect(sparks.decide(first, spark.id, "accept", randomUUID())).rejects.toMatchObject({
      code: "DECISION_EXPIRED",
    });
  });
});
