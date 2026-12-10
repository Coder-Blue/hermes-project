import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createCallRepository } from "../src/repositories/calls.js";
import { createSparkRepository } from "../src/repositories/sparks.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("direct call metadata", () => {
  it("requires friendship, authorizes the callee, and clears active pointers on end", async () => {
    const [first, second, outsider] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const calls = createCallRepository(fixture.clients.firestore, fixture.now);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    await expect(calls.invite(first, second, randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await sparks.end(first, spark.id, randomUUID());
    await sparks.decide(first, spark.id, "accept", randomUUID());
    await sparks.decide(second, spark.id, "accept", randomUUID());
    const call = await calls.invite(first, second, randomUUID());
    await expect(calls.respond(first, call.id, "accept", randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(calls.get(outsider, call.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await calls.respond(second, call.id, "accept", randomUUID());
    expect((await calls.get(first, call.id)).state).toBe("active");
    await calls.end(first, call.id, randomUUID());
    expect((await fixture.accounts.requireEligible(second)).active_call_id).toBeNull();
    const pending = await calls.invite(first, second, randomUUID());
    await sparks.removeFriend(first, second, randomUUID());
    await expect(calls.respond(second, pending.id, "accept", randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
