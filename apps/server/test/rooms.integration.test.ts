import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRoomRepository } from "../src/repositories/rooms.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("authoritative room membership", () => {
  it("serializes the last room slot, authorizes membership, and enforces the minimum", async () => {
    const users = await Promise.all(Array.from({ length: 7 }, () => fixture.user()));
    const [owner, second, third, fourth, fifth, sixth, outsider] = users;

    if (!owner || !second || !third || !fourth || !fifth || !sixth || !outsider)
      throw new Error("Missing test users");
    const rooms = createRoomRepository(fixture.clients.firestore, fixture.now);
    const room = await rooms.create(owner, randomUUID());
    await rooms.join(second, room.id, randomUUID());
    expect((await rooms.get(owner, room.id)).state).toBe("created");
    await rooms.join(third, room.id, randomUUID());
    await rooms.join(fourth, room.id, randomUUID());

    const results = await Promise.allSettled([
      rooms.join(fifth, room.id, randomUUID()),
      rooms.join(sixth, room.id, randomUUID()),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect((await rooms.get(owner, room.id)).members).toHaveLength(5);
    await expect(rooms.get(outsider, room.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(rooms.end(second, room.id, randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await rooms.end(owner, room.id, randomUUID());
    await expect(rooms.join(outsider, room.id, randomUUID())).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
  });
});
