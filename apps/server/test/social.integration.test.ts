import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRealtimeRepository } from "../src/repositories/realtime-data.js";
import { createChatRepository } from "../src/repositories/chat.js";
import { createSparkRepository } from "../src/repositories/sparks.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("private decisions and direct chat", () => {
  it("creates exactly one friendship for concurrent mutual decisions, then paginates messages", async () => {
    const [first, second, outsider] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const chat = createChatRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await chat.send(first, { kind: "spark", id: spark.id }, "Chào trong Spark", randomUUID());
    await expect(sparks.create(first, outsider, randomUUID(), claim)).rejects.toMatchObject({
      code: "USER_BUSY",
    });
    await sparks.end(first, spark.id, randomUUID());

    const choices = await Promise.all([
      sparks.decide(first, spark.id, "accept", randomUUID()),
      sparks.decide(second, spark.id, "accept", randomUUID()),
    ]);

    const connected = choices.find((choice) => choice.outcome === "connected");
    expect(connected).toBeDefined();
    expect((await sparks.decide(first, spark.id, "accept", randomUUID())).changed).toBe(false);
    const friends = await sparks.listFriends(first, { limit: 10 });
    expect(friends.items).toHaveLength(1);
    const conversationId = friends.items[0]?.conversation_id;
    expect(conversationId).toBe(connected?.id);

    if (!conversationId) throw new Error("Missing conversation");
    const channel = { kind: "direct", id: conversationId } as const;
    const requestId = randomUUID();
    const message = await chat.send(first, channel, "Xin chào", requestId);
    expect((await chat.send(first, channel, "Xin chào", requestId)).replayed).toBe(true);
    await chat.send(second, channel, "Chào bạn", randomUUID());
    await expect(chat.history(outsider, channel, { limit: 10 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const page = await chat.history(second, channel, { limit: 1 });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).not.toBeNull();

    if (!page.nextCursor) throw new Error("Missing cursor");
    const next = await chat.history(second, channel, { limit: 1, cursor: page.nextCursor });
    expect(next.items).toHaveLength(1);
    expect(next.items[0]?.id).not.toBe(page.items[0]?.id);
    await chat.receipt(second, channel, message.id, "read", randomUUID());
    expect((await chat.listConversations(first, { limit: 10 })).items).toHaveLength(1);

    const realtime = createRealtimeRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.now,
    );

    await realtime.typing(first, channel, true);
    expect(await realtime.readTyping(second, channel)).toContain(first);
    fixture.clock.milliseconds += 5001;
    expect(await realtime.readTyping(second, channel)).not.toContain(first);
  });

  it("never reveals the other decision and refuses expired decisions", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await sparks.end(first, spark.id, randomUUID());
    expect((await sparks.decide(first, spark.id, "accept", randomUUID())).outcome).toBe("pending");
    expect((await sparks.decide(second, spark.id, "decline", randomUUID())).outcome).toBe(
      "pending",
    );
    expect((await sparks.listFriends(first, { limit: 10 })).items).toHaveLength(0);
    expect(await sparks.get(first, spark.id)).not.toHaveProperty("decisions");
    fixture.clock.milliseconds += 61_000;
    await expect(sparks.decide(first, spark.id, "accept", randomUUID())).rejects.toMatchObject({
      code: "DECISION_EXPIRED",
    });
  });

  it("rejects immediately repeated pairs and removes friendship access for both users", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const sparks = createSparkRepository(fixture.clients.firestore, fixture.now);
    const chat = createChatRepository(fixture.clients.firestore, fixture.now);
    const claim = await fixture.queuePair(first, second);
    const spark = await sparks.create(first, second, randomUUID(), claim);
    await sparks.end(first, spark.id, randomUUID());
    await sparks.decide(first, spark.id, "accept", randomUUID());
    const friendship = await sparks.decide(second, spark.id, "accept", randomUUID());
    await sparks.removeFriend(first, second, randomUUID());
    expect((await sparks.decide(first, spark.id, "accept", randomUUID())).outcome).toBe("pending");
    expect((await sparks.listFriends(first, { limit: 10 })).items).toHaveLength(0);
    await expect(
      chat.send(second, { kind: "direct", id: friendship.id }, "Tin nhắn", randomUUID()),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(sparks.create(first, second, randomUUID(), claim)).rejects.toMatchObject({
      code: "PAIR_REPEATED",
    });
  });
});
