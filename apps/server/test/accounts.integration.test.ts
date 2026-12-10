import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as v from "valibot";
import { createDeviceSessionRepository } from "../src/repositories/device-sessions.js";

import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("Firebase accounts and sessions", () => {
  it("does not rerun completed provider revocations and supports stopped-worker recovery", async () => {
    const [actor, moderator] = await Promise.all([fixture.user(), fixture.user()]);
    let calls = 0;

    const sessions = createDeviceSessionRepository(
      fixture.clients.firestore,
      {
        getUser: (uid) => fixture.clients.auth.getUser(uid),
        async revokeRefreshTokens(uid) {
          calls += 1;
          await fixture.clients.auth.revokeRefreshTokens(uid);
        },
      },
      fixture.now,
    );

    const requestId = randomUUID();
    const revoked = await sessions.revokeAllSessions(actor, requestId);
    const current = await fixture.sessions.createSession(actor, "Máy tính", randomUUID());
    await sessions.revokeAllSessions(actor, requestId);
    expect(calls).toBe(1);
    await fixture.accounts.requireSession(actor, current.id, current.secret);
    await fixture.clients.auth.setCustomUserClaims(moderator, { moderator: true });
    await fixture.clients.firestore
      .doc(`users/${actor}`)
      .update({ session_revocation_id: revoked.id });
    await fixture.clients.firestore
      .doc(`revocation_effects/${revoked.id}`)
      .update({ state: "processing" });
    await fixture.clients.firestore.doc(`operations/${revoked.id}`).delete();
    await sessions.recoverSessionRevocation(moderator, actor, requestId, randomUUID());
    expect((await fixture.accounts.requireEligible(actor)).session_revocation_id).toBeNull();
    expect(calls).toBe(2);
  });
  it("binds requests to a device secret and requires recent authentication for issuance", async () => {
    const uid = await fixture.user();
    const token = await fixture.clients.auth.createCustomToken(uid);

    const response = await fetch(
      `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-key`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, returnSecureToken: true }),
      },
    );

    const identity = v.parse(v.object({ idToken: v.string() }), await response.json());
    fixture.clock.milliseconds = Date.now();
    const session = await fixture.accounts.issueSession(identity.idToken, "Máy tính", randomUUID());

    if (!session.secret) throw new Error("Missing session secret");
    expect(await fixture.accounts.authenticate(identity.idToken, session.id, session.secret)).toBe(
      uid,
    );
    await expect(
      fixture.accounts.authenticate(identity.idToken, session.id, "0".repeat(64)),
    ).rejects.toMatchObject({ code: "SESSION_REVOKED" });
    expect((await fixture.accounts.listSessions(uid))[0]).not.toHaveProperty("secret_hash");
    await fixture.accounts.revokeSession(uid, session.id, randomUUID());
    await expect(
      fixture.accounts.issueSession(identity.idToken, "Máy tính", randomUUID()),
    ).rejects.toMatchObject({ code: "REAUTH_REQUIRED" });
  });
  it("registers verified identities once and enforces the age gate", async () => {
    const uid = randomUUID();
    await fixture.clients.auth.createUser({
      uid,
      email: `${uid}@example.test`,
      emailVerified: true,
    });

    try {
      const requestId = randomUUID();
      await fixture.accounts.register(uid, requestId);
      expect((await fixture.accounts.register(uid, requestId)).replayed).toBe(true);
      await expect(fixture.accounts.requireEligible(uid)).rejects.toMatchObject({
        code: "AGE_GATE_REQUIRED",
      });
      await expect(
        fixture.accounts.completeAgeGate(uid, "2010-01-01", randomUUID()),
      ).rejects.toMatchObject({ code: "AGE_RESTRICTED" });
      await fixture.accounts.completeAgeGate(uid, "2008-12-10", randomUUID());
      expect((await fixture.accounts.requireEligible(uid)).status).toBe("active");
    } finally {
      await fixture.clients.auth.deleteUser(uid);
    }
  });

  it("rejects unverified identities and idempotency-key reuse", async () => {
    const uid = randomUUID();
    await fixture.clients.auth.createUser({ uid, email: `${uid}@example.test` });

    try {
      await expect(fixture.accounts.register(uid, randomUUID())).rejects.toMatchObject({
        code: "IDENTITY_UNVERIFIED",
      });
    } finally {
      await fixture.clients.auth.deleteUser(uid);
    }

    const actor = await fixture.user();
    const requestId = randomUUID();
    await fixture.sessions.createSession(actor, "Máy tính", requestId);
    await expect(
      fixture.sessions.createSession(actor, "Thiết bị khác", requestId),
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
  });

  it("revokes only an owned device session and rejects expired sessions", async () => {
    const actor = await fixture.user();
    const other = await fixture.user();
    const session = await fixture.sessions.createSession(actor, "Máy tính", randomUUID());
    expect((await fixture.accounts.listSessions(actor)).length).toBe(1);
    await expect(
      fixture.accounts.revokeSession(other, session.id, randomUUID()),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await fixture.accounts.revokeSession(actor, session.id, randomUUID());
    await expect(
      fixture.accounts.requireSession(actor, session.id, session.secret),
    ).rejects.toMatchObject({
      code: "SESSION_REVOKED",
    });
    const next = await fixture.sessions.createSession(actor, "Phiên mới", randomUUID());
    await fixture.accounts.revokeAllSessions(actor, randomUUID());
    await expect(
      fixture.accounts.requireSession(actor, next.id, next.secret),
    ).rejects.toMatchObject({
      code: "SESSION_REVOKED",
    });
  });
});
