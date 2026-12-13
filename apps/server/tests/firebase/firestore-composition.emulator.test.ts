import { deleteApp, getApps } from "firebase-admin/app";
import * as v from "valibot";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createDevTokenVerifier } from "../../src/middleware/auth.js";
import { authHeaders } from "../support/helpers.js";

const emulatorEnv = {
  NODE_ENV: "development",
  ALLOW_DEV_AUTH: "true",
  PERSISTENCE: "firestore",
  FIREBASE_MODE: "emulator",
  FIREBASE_PROJECT_ID: "demo-hermes",
  GCLOUD_PROJECT: "demo-hermes",
  FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099",
  FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080",
  FIREBASE_DATABASE_EMULATOR_HOST: process.env.FIREBASE_DATABASE_EMULATOR_HOST ?? "127.0.0.1:9000",
};

function jsonHeaders(token: string) {
  return {
    ...authHeaders(token),
    "Content-Type": "application/json",
  };
}

afterAll(async () => {
  await Promise.all(getApps().map((app) => deleteApp(app)));
});

describe("Firestore and Realtime Database composition", () => {
  it("boots the default runtime against emulators and survives a restart", async () => {
    const app = createApp({ envSource: emulatorEnv, tokenVerifier: createDevTokenVerifier() });

    const ready = await app.request("/ready");

    expect(ready.status).toBe(200);
    await expect(ready.json()).resolves.toMatchObject({
      status: "ready",
      checks: {
        authVerifier: true,
        firestore: true,
        database: true,
      },
    });

    const verifyAge = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: jsonHeaders("dev-composition-alice"),
      body: JSON.stringify({ birthDate: "1999-05-01", displayName: "Minh Anh" }),
    });

    expect(verifyAge.status).toBe(200);

    await expect(verifyAge.json()).resolves.toMatchObject({
      user: {
        id: "composition-alice",
        displayName: "Minh Anh",
        isAgeVerified: true,
      },
      needsAgeVerification: false,
    });

    const patchProfile = await app.request("/api/v1/profile", {
      method: "PATCH",
      headers: jsonHeaders("dev-composition-alice"),
      body: JSON.stringify({
        bio: "Thich ca phe",
        languages: ["vi"],
        dateMode: { enabled: true, matchableFields: ["languages"] },
      }),
    });

    expect(patchProfile.status).toBe(200);
    await expect(patchProfile.json()).resolves.toMatchObject({
      profile: { bio: "Thich ca phe", languages: ["vi"] },
    });

    const queued = await app.request("/api/v1/spark/queue", {
      method: "POST",
      headers: jsonHeaders("dev-composition-alice"),
      body: JSON.stringify({ dateMode: false }),
    });

    expect(queued.status).toBe(200);
    await expect(queued.json()).resolves.toMatchObject({ status: "queued" });

    const room = await app.request("/api/v1/rooms", {
      method: "POST",
      headers: jsonHeaders("dev-composition-alice"),
      body: JSON.stringify({ title: "Phong emulator", maxParticipants: 5 }),
    });

    expect(room.status).toBe(201);

    const roomBody = v.parse(
      v.object({ room: v.object({ id: v.pipe(v.string(), v.minLength(1)) }) }),
      await room.json(),
    );

    const roomRead = await app.request(`/api/v1/rooms/${roomBody.room.id}`, {
      headers: authHeaders("dev-composition-alice"),
    });

    expect(roomRead.status).toBe(200);

    const restarted = createApp({
      envSource: emulatorEnv,
      tokenVerifier: createDevTokenVerifier(),
    });

    const session = await restarted.request("/api/v1/auth/session", {
      headers: authHeaders("dev-composition-alice"),
    });

    expect(session.status).toBe(200);
    await expect(session.json()).resolves.toMatchObject({
      user: {
        id: "composition-alice",
        displayName: "Minh Anh",
        isAgeVerified: true,
      },
    });

    const profile = await restarted.request("/api/v1/profile", {
      headers: authHeaders("dev-composition-alice"),
    });

    expect(profile.status).toBe(200);
    await expect(profile.json()).resolves.toMatchObject({
      profile: { bio: "Thich ca phe", languages: ["vi"] },
    });

    const queueStatus = await restarted.request("/api/v1/spark/session", {
      headers: authHeaders("dev-composition-alice"),
    });

    expect(queueStatus.status).toBe(200);
    await expect(queueStatus.json()).resolves.toMatchObject({
      queueEntry: { userId: "composition-alice" },
    });
  });
});
