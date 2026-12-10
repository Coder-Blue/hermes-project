import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createModerationRepository } from "../src/repositories/moderation.js";
import { createRoomRepository } from "../src/repositories/rooms.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("moderator-controlled account restriction", () => {
  it("requires a moderator claim and invalidates membership and old device sessions", async () => {
    const [moderator, target, owner] = await Promise.all([
      fixture.user(),
      fixture.user(),
      fixture.user(),
    ]);

    const moderation = createModerationRepository(
      fixture.clients.firestore,
      fixture.clients.database,
      fixture.clients.auth,
      fixture.now,
    );

    const rooms = createRoomRepository(fixture.clients.firestore, fixture.now);
    const room = await rooms.create(owner, randomUUID());
    await rooms.join(target, room.id, randomUUID());
    const session = await fixture.sessions.createSession(target, "Máy tính", randomUUID());
    await expect(
      moderation.setStatus(owner, target, "suspended", randomUUID()),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await fixture.clients.auth.setCustomUserClaims(moderator, { moderator: true });
    await moderation.setStatus(moderator, target, "suspended", randomUUID());
    await expect(fixture.accounts.requireEligible(target)).rejects.toMatchObject({
      code: "ACCOUNT_RESTRICTED",
    });
    expect((await rooms.get(owner, room.id)).members).not.toContain(target);
    await moderation.setStatus(moderator, target, "active", randomUUID());
    await expect(
      fixture.accounts.requireSession(target, session.id, session.secret),
    ).rejects.toMatchObject({ code: "SESSION_REVOKED" });
  });
});
