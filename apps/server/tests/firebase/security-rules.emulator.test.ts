import { beforeAll, describe, expect, it } from "vitest";
import * as v from "valibot";
import { loadServerEnv } from "../../src/lib/env.js";

const projectId = "demo-hermes";
const authUrl = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const firestoreUrl = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents`;
const databaseUrl = "http://127.0.0.1:9000";
const namespace = `${projectId}-default-rtdb`;
const AuthResponseSchema = v.object({ idToken: v.string(), localId: v.string() });

type TestUser = { uid: string; token: string };

let alice: TestUser;
let bob: TestUser;
let carol: TestUser;

async function signUpUser(): Promise<TestUser> {
  const response = await fetch(`${authUrl}/accounts:signUp?key=emulator-only`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  });

  expect(response.status).toBe(200);
  const parsed = v.parse(AuthResponseSchema, await response.json());

  return { uid: parsed.localId, token: parsed.idToken };
}

type FirestoreFieldValue =
  | { stringValue: string }
  | { nullValue: null }
  | { booleanValue: boolean };

type RtdbSeedValue = { online: boolean } | { date_mode: boolean };

async function seedFirestoreDoc(
  path: string,
  fields: Record<string, FirestoreFieldValue>,
): Promise<void> {
  const response = await fetch(`${firestoreUrl}/${path}`, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });

  expect(response.status).toBe(200);
}

async function seedDatabasePath(path: string, value: RtdbSeedValue): Promise<void> {
  const response = await fetch(`${databaseUrl}/${path}.json?ns=${namespace}`, {
    method: "PUT",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });

  expect(response.status).toBe(200);
}

function firestoreHeaders(token: string | null): Headers {
  const headers = new Headers({ "Content-Type": "application/json" });

  if (token !== null) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return headers;
}

async function expectFirestoreRead(
  path: string,
  token: string | null,
  status: number,
): Promise<void> {
  const res = await fetch(`${firestoreUrl}/${path}`, { headers: firestoreHeaders(token) });
  expect(res.status, `GET ${path}`).toBe(status);
}

async function expectFirestoreWriteDenied(path: string, token: string | null): Promise<void> {
  const res = await fetch(`${firestoreUrl}/${path}`, {
    method: "PATCH",
    headers: firestoreHeaders(token),
    body: JSON.stringify({ fields: { tampered: { booleanValue: true } } }),
  });

  expect(res.status, `PATCH ${path}`).toBe(403);
}

async function expectDatabaseRead(
  path: string,
  token: string | null,
  status: number,
): Promise<void> {
  const url = new URL(`${databaseUrl}/${path}.json`);
  url.searchParams.set("ns", namespace);

  if (token !== null) {
    url.searchParams.set("auth", token);
  }

  const res = await fetch(url);
  expect(res.status, `RTDB GET ${path}`).toBe(status);
}

async function expectDatabaseWriteDenied(path: string, token: string | null): Promise<void> {
  const url = new URL(`${databaseUrl}/${path}.json`);
  url.searchParams.set("ns", namespace);

  if (token !== null) {
    url.searchParams.set("auth", token);
  }

  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tampered: true }),
  });

  expect(res.status, `RTDB PUT ${path}`).toBe(401);
}

beforeAll(async () => {
  loadServerEnv(process.env);
  expect(process.env.GCLOUD_PROJECT).toBe(projectId);

  [alice, bob, carol] = await Promise.all([signUpUser(), signUpUser(), signUpUser()]);

  await seedFirestoreDoc(`users/${alice.uid}`, { display_name: { stringValue: "Alice" } });
  await seedFirestoreDoc(`profiles/${alice.uid}`, { bio: { stringValue: "Bio" } });
  await seedFirestoreDoc(`spark_sessions/spark-1`, {
    user_a: { stringValue: alice.uid },
    user_b: { stringValue: bob.uid },
  });
  await seedFirestoreDoc(`spark_active_users/${alice.uid}`, {
    spark_id: { stringValue: "spark-1" },
  });
  await seedFirestoreDoc(`spark_decisions/dec:spark-1:${alice.uid}`, {
    spark_id: { stringValue: "spark-1" },
    user_id: { stringValue: alice.uid },
    decision: { stringValue: "accept" },
  });
  await seedFirestoreDoc(`friendships/fr:pair-1`, {
    user_low: { stringValue: alice.uid },
    user_high: { stringValue: bob.uid },
  });
  await seedFirestoreDoc(`blocks/blk:alice-bob`, {
    blocker_id: { stringValue: alice.uid },
    blocked_id: { stringValue: bob.uid },
  });
  await seedFirestoreDoc(`reports/rep-1`, {
    reporter_id: { stringValue: alice.uid },
    reported_user_id: { stringValue: bob.uid },
  });
  await seedFirestoreDoc(`conversations/conv-1`, {
    user_low: { stringValue: alice.uid },
    user_high: { stringValue: bob.uid },
  });
  await seedFirestoreDoc(`conversations/conv-1/messages/msg-1`, {
    conversation_id: { stringValue: "conv-1" },
    sender_id: { stringValue: alice.uid },
    body: { stringValue: "Xin chao" },
  });
  await seedFirestoreDoc(`conversation_friendships/convlock:pair-1`, {
    conversation_id: { stringValue: "conv-1" },
  });
  await seedFirestoreDoc(`rooms/room-1`, { owner_id: { stringValue: alice.uid } });
  await seedFirestoreDoc(`rooms/room-1/participants/${alice.uid}`, {
    user_id: { stringValue: alice.uid },
    left_at: { nullValue: null },
  });
  await seedFirestoreDoc(`rooms/room-1/participants/${carol.uid}`, {
    user_id: { stringValue: carol.uid },
    left_at: { stringValue: "2026-12-12T10:05:00.000Z" },
  });
  await seedFirestoreDoc(`room_memberships/${alice.uid}/rooms/room-1`, {
    room_id: { stringValue: "room-1" },
  });
  await seedFirestoreDoc(`calls/call-1`, {
    caller_id: { stringValue: alice.uid },
    callee_id: { stringValue: bob.uid },
  });
  await seedFirestoreDoc(`active_call_users/${alice.uid}`, {
    call_id: { stringValue: "call-1" },
  });

  await seedDatabasePath(`presence/${alice.uid}`, { online: true });
  await seedDatabasePath(`queue/${alice.uid}`, { date_mode: false });
});

describe("F9 security rules", () => {
  it("denies all direct Firestore client writes across every collection", async () => {
    const paths = [
      `users/${alice.uid}`,
      `profiles/${alice.uid}`,
      "spark_sessions/spark-1",
      `spark_active_users/${alice.uid}`,
      `spark_decisions/dec:spark-1:${alice.uid}`,
      "friendships/fr:pair-1",
      "blocks/blk:alice-bob",
      "reports/rep-1",
      "conversations/conv-1",
      "conversations/conv-1/messages/msg-1",
      "conversation_friendships/convlock:pair-1",
      "rooms/room-1",
      `rooms/room-1/participants/${alice.uid}`,
      `room_memberships/${alice.uid}/rooms/room-1`,
      "calls/call-1",
      `active_call_users/${alice.uid}`,
      "unknown_collection/doc-1",
    ];

    for (const path of paths) {
      await expectFirestoreWriteDenied(path, null);
      await expectFirestoreWriteDenied(path, alice.token);
      await expectFirestoreWriteDenied(path, carol.token);
    }
  });

  it("scopes Firestore reads to authenticated owners and active participants only", async () => {
    await expectFirestoreRead(`users/${alice.uid}`, alice.token, 200);
    await expectFirestoreRead(`users/${alice.uid}`, bob.token, 403);
    await expectFirestoreRead(`users/${alice.uid}`, null, 403);

    await expectFirestoreRead(`profiles/${alice.uid}`, alice.token, 200);
    await expectFirestoreRead(`profiles/${alice.uid}`, bob.token, 403);

    await expectFirestoreRead("spark_sessions/spark-1", alice.token, 200);
    await expectFirestoreRead("spark_sessions/spark-1", bob.token, 200);
    await expectFirestoreRead("spark_sessions/spark-1", carol.token, 403);

    await expectFirestoreRead(`spark_active_users/${alice.uid}`, alice.token, 200);
    await expectFirestoreRead(`spark_active_users/${alice.uid}`, bob.token, 403);

    await expectFirestoreRead(`spark_decisions/dec:spark-1:${alice.uid}`, alice.token, 200);
    await expectFirestoreRead(`spark_decisions/dec:spark-1:${alice.uid}`, bob.token, 403);

    await expectFirestoreRead("friendships/fr:pair-1", alice.token, 200);
    await expectFirestoreRead("friendships/fr:pair-1", bob.token, 200);
    await expectFirestoreRead("friendships/fr:pair-1", carol.token, 403);

    await expectFirestoreRead("blocks/blk:alice-bob", alice.token, 200);
    await expectFirestoreRead("blocks/blk:alice-bob", bob.token, 403);

    await expectFirestoreRead("reports/rep-1", alice.token, 200);
    await expectFirestoreRead("reports/rep-1", bob.token, 403);

    await expectFirestoreRead("conversations/conv-1", alice.token, 200);
    await expectFirestoreRead("conversations/conv-1", bob.token, 200);
    await expectFirestoreRead("conversations/conv-1", carol.token, 403);

    await expectFirestoreRead("conversations/conv-1/messages/msg-1", alice.token, 200);
    await expectFirestoreRead("conversations/conv-1/messages/msg-1", bob.token, 200);
    await expectFirestoreRead("conversations/conv-1/messages/msg-1", carol.token, 403);

    await expectFirestoreRead("conversation_friendships/convlock:pair-1", alice.token, 403);

    await expectFirestoreRead("rooms/room-1", alice.token, 200);
    await expectFirestoreRead("rooms/room-1", carol.token, 403);
    await expectFirestoreRead("rooms/room-1", bob.token, 403);

    await expectFirestoreRead(`rooms/room-1/participants/${alice.uid}`, alice.token, 200);
    await expectFirestoreRead(`rooms/room-1/participants/${alice.uid}`, carol.token, 403);

    // An active participant must not read a departed or evicted seat, which
    // records `left_at` and `leave_reason` (for example "blocked").
    await expectFirestoreRead(`rooms/room-1/participants/${carol.uid}`, alice.token, 403);
    await expectFirestoreRead(`rooms/room-1/participants/${carol.uid}`, carol.token, 403);

    await expectFirestoreRead(`room_memberships/${alice.uid}/rooms/room-1`, alice.token, 200);
    await expectFirestoreRead(`room_memberships/${alice.uid}/rooms/room-1`, bob.token, 403);

    await expectFirestoreRead("calls/call-1", alice.token, 200);
    await expectFirestoreRead("calls/call-1", bob.token, 200);
    await expectFirestoreRead("calls/call-1", carol.token, 403);

    await expectFirestoreRead(`active_call_users/${alice.uid}`, alice.token, 200);
    await expectFirestoreRead(`active_call_users/${alice.uid}`, bob.token, 403);
  });

  it("restricts Realtime Database presence reads to owner and denies all queue and client writes", async () => {
    await expectDatabaseRead(`presence/${alice.uid}`, alice.token, 200);
    await expectDatabaseRead(`presence/${alice.uid}`, bob.token, 401);
    await expectDatabaseRead(`presence/${alice.uid}`, null, 401);

    await expectDatabaseRead(`queue/${alice.uid}`, alice.token, 401);
    await expectDatabaseRead(`queue/${alice.uid}`, null, 401);
    await expectDatabaseRead("", alice.token, 401);

    await expectDatabaseWriteDenied(`presence/${alice.uid}`, alice.token);
    await expectDatabaseWriteDenied(`presence/${alice.uid}`, null);
    await expectDatabaseWriteDenied(`queue/${alice.uid}`, alice.token);
    await expectDatabaseWriteDenied(`queue/${alice.uid}`, null);
  });
});
