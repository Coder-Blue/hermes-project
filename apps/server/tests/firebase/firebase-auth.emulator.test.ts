import { setTimeout as delay } from "node:timers/promises";
import { type App, deleteApp } from "firebase-admin/app";
import { type Auth, type DecodedIdToken, getAuth } from "firebase-admin/auth";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as v from "valibot";
import { createFirebaseAuthApp } from "../../src/repositories/firebase/auth-app.js";
import { createFirebaseTokenVerifier } from "../../src/repositories/firebase/auth-verifier.js";
import { authHeaders, createTestApp } from "../support/helpers.js";
import {
  type TokenVerifierFixture,
  runTokenVerifierContractTests,
} from "../support/token-verifier.contract.js";

const SignUpSchema = v.object({ idToken: v.string(), localId: v.string(), email: v.string() });
let firebaseApp: App | undefined;
let auth: Auth;
let fixture: TokenVerifierFixture;

async function signUp() {
  const response = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-only",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `f2-${crypto.randomUUID()}@example.com`,
        password: crypto.randomUUID(),
        returnSecureToken: true,
      }),
    },
  );

  expect(response.status).toBe(200);

  return v.parse(SignUpSchema, await response.json());
}

function unsignedEmulatorToken(token: string, decoded: DecodedIdToken): string {
  const header = token.split(".")[0];

  if (header === undefined) {
    throw new Error("Emulator token header is missing");
  }

  // Only the Auth emulator accepts these unsigned expiry/revocation fixtures.
  return `${header}.${Buffer.from(JSON.stringify(decoded)).toString("base64url")}.`;
}

beforeAll(async () => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-hermes");
  firebaseApp = createFirebaseAuthApp(process.env);
  auth = getAuth(firebaseApp);
  const verifier = createFirebaseTokenVerifier(auth);
  const valid = await signUp();
  const revoked = await signUp();
  const validClaims = await auth.verifyIdToken(valid.idToken, true);
  const revokedToken = revoked.idToken;

  expect(await verifier.verifyIdToken(revokedToken)).not.toBeNull();
  // Firebase revocation timestamps have one-second granularity.
  await delay(1100);
  await auth.revokeRefreshTokens(revoked.localId);

  fixture = {
    verifier,
    principal: {
      uid: valid.localId,
      email: valid.email,
      phoneNumber: null,
      signInProvider: "password",
    },
    validToken: valid.idToken,
    invalidToken: "invalid-token",
    expiredToken: unsignedEmulatorToken(valid.idToken, { ...validClaims, exp: 1 }),
    revokedToken,
  };
});

afterAll(async () => {
  if (firebaseApp !== undefined) {
    await deleteApp(firebaseApp);
  }
});

runTokenVerifierContractTests("Firebase Admin Auth emulator", () => fixture);

describe("F2 real SDK authentication", () => {
  it("proves the expired fixture reaches the SDK expiry check", async () => {
    await expect(auth.verifyIdToken(fixture.expiredToken, true)).rejects.toMatchObject({
      code: "auth/id-token-expired",
    });
  });

  it("proves revoked credentials reach the SDK revocation check", async () => {
    await expect(auth.verifyIdToken(fixture.revokedToken, true)).rejects.toMatchObject({
      code: "auth/id-token-revoked",
    });
  });

  it("bootstraps an M1 session through the injected Firebase verifier", async () => {
    const app = createTestApp({ tokenVerifier: fixture.verifier, allowDevAuth: false });

    const response = await app.request("/api/v1/auth/session", {
      headers: authHeaders(fixture.validToken),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      user: { id: fixture.principal.uid, email: fixture.principal.email },
      needsAgeVerification: true,
    });
  });

  it("refuses a revoked token at the existing HTTP boundary", async () => {
    const app = createTestApp({ tokenVerifier: fixture.verifier, allowDevAuth: false });

    const response = await app.request("/api/v1/auth/session", {
      headers: authHeaders(fixture.revokedToken),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });
});
