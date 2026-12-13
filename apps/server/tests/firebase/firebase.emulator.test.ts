import { beforeAll, describe, expect, it } from "vitest";
import * as v from "valibot";
import { loadServerEnv } from "../../src/lib/env.js";

const projectId = "demo-hermes";
const authUrl = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const firestoreUrl = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents`;
const databaseUrl = `http://127.0.0.1:9000`;
const namespace = `${projectId}-default-rtdb`;
const AuthResponseSchema = v.object({ idToken: v.string(), localId: v.string() });
let idToken: string;
let userId: string;

beforeAll(async () => {
  loadServerEnv(process.env);
  expect(process.env.GCLOUD_PROJECT).toBe(projectId);

  const signUp = await fetch(`${authUrl}/accounts:signUp?key=emulator-only`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  });

  expect(signUp.status).toBe(200);
  const auth = v.parse(AuthResponseSchema, await signUp.json());
  idToken = auth.idToken;
  userId = auth.localId;

  const firestoreSeed = await fetch(`${firestoreUrl}/users/${userId}`, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { fixture: { booleanValue: true } } }),
  });

  expect(firestoreSeed.status).toBe(200);

  const databaseSeed = await fetch(`${databaseUrl}/presence/${userId}.json?ns=${namespace}`, {
    method: "PUT",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fixture: true }),
  });

  expect(databaseSeed.status).toBe(200);
});

describe("F1/F9 default-deny baseline rules", () => {
  it.each([false, true])(
    "denies unowned Firestore reads and all direct writes, authenticated=%s",
    async (authenticated) => {
      const headers = new Headers({ "Content-Type": "application/json" });

      if (authenticated) {
        headers.set("Authorization", `Bearer ${idToken}`);
      }

      for (const path of ["profiles/other", "queue/other"]) {
        const read = await fetch(`${firestoreUrl}/${path}`, { headers });
        expect(read.status).toBe(403);
      }

      for (const path of [`users/${userId}`, "profiles/other", "queue/other"]) {
        const write = await fetch(`${firestoreUrl}/${path}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ fields: { fixture: { booleanValue: false } } }),
        });

        expect(write.status).toBe(403);
      }
    },
  );

  it.each([false, true])(
    "denies Database queue reads, unowned presence reads, and all writes, authenticated=%s",
    async (authenticated) => {
      for (const path of ["", "presence/other", `queue/${userId}`]) {
        const url = new URL(`${databaseUrl}/${path}.json`);
        url.searchParams.set("ns", namespace);

        if (authenticated) {
          url.searchParams.set("auth", idToken);
        }

        const read = await fetch(url);
        expect(read.status).toBe(401);
      }

      for (const path of ["", `presence/${userId}`, "presence/other", `queue/${userId}`]) {
        const url = new URL(`${databaseUrl}/${path}.json`);
        url.searchParams.set("ns", namespace);

        if (authenticated) {
          url.searchParams.set("auth", idToken);
        }

        const write = await fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fixture: false }),
        });

        expect(write.status).toBe(401);
      }
    },
  );
});
