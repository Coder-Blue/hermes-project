import {
  AuthErrorCode,
  FirebaseAuthError,
  type Auth,
  type DecodedIdToken,
} from "firebase-admin/auth";
import { describe, expect, it, vi } from "vitest";
import { authHeaders, createTestApp } from "../support/helpers.js";
import { runTokenVerifierContractTests } from "../support/token-verifier.contract.js";
import { createFirebaseTokenVerifier } from "../../src/repositories/firebase/auth-verifier.js";

function claims(): DecodedIdToken {
  return {
    aud: "hermes-project-209b6",
    iss: "https://securetoken.google.com/hermes-project-209b6",
    sub: "alice",
    uid: "alice",
    auth_time: 100,
    iat: 100,
    exp: 200,
    email: "alice@example.com",
    phone_number: "+84912345678",
    firebase: { sign_in_provider: "password", identities: {} },
    private_claim: "never-return-this",
  };
}

function denied(code: string): FirebaseAuthError {
  return new FirebaseAuthError({ code, message: "provider-secret-must-not-escape" });
}

function authClient(): Pick<Auth, "verifyIdToken"> {
  return {
    async verifyIdToken(token, checkRevoked) {
      expect(checkRevoked).toBe(true);

      switch (token) {
        case "valid-token":
          return claims();
        case "expired-token":
          throw denied(AuthErrorCode.ID_TOKEN_EXPIRED);
        case "revoked-token":
          throw denied(AuthErrorCode.ID_TOKEN_REVOKED);
        default:
          throw denied(AuthErrorCode.INVALID_ID_TOKEN);
      }
    },
  };
}

runTokenVerifierContractTests("Firebase unit adapter", () => ({
  verifier: createFirebaseTokenVerifier(authClient()),
  principal: {
    uid: "alice",
    email: "alice@example.com",
    phoneNumber: "+84912345678",
    signInProvider: "password",
  },
  validToken: "valid-token",
  invalidToken: "invalid-token",
  expiredToken: "expired-token",
  revokedToken: "revoked-token",
}));

describe("Firebase token verifier", () => {
  it("checks revocation on every request and does not reuse a cached decision", async () => {
    let revoked = false;

    const verifier = createFirebaseTokenVerifier({
      async verifyIdToken(token, checkRevoked) {
        expect(token).toBe("same-token");
        expect(checkRevoked).toBe(true);

        if (revoked) {
          throw denied(AuthErrorCode.ID_TOKEN_REVOKED);
        }

        return claims();
      },
    });

    expect(await verifier.verifyIdToken("same-token")).not.toBeNull();
    revoked = true;
    expect(await verifier.verifyIdToken("same-token")).toBeNull();
  });

  it("maps absent email and phone to null", async () => {
    const { email: _email, phone_number: _phone, ...anonymous } = claims();

    const verifier = createFirebaseTokenVerifier({
      async verifyIdToken() {
        return { ...anonymous, firebase: { sign_in_provider: "anonymous", identities: {} } };
      },
    });

    expect(await verifier.verifyIdToken("token")).toEqual({
      uid: "alice",
      email: null,
      phoneNumber: null,
      signInProvider: "anonymous",
    });
  });

  it.each([
    AuthErrorCode.USER_DISABLED,
    AuthErrorCode.USER_NOT_FOUND,
    AuthErrorCode.INVALID_ARGUMENT,
  ])("rejects the authentication failure %s", async (code) => {
    const verifier = createFirebaseTokenVerifier({
      async verifyIdToken() {
        throw denied(code);
      },
    });

    expect(await verifier.verifyIdToken("token")).toBeNull();
  });

  it.each(["", " "])("rejects empty token %s without calling Firebase", async (token) => {
    const verifyIdToken = vi.fn<Auth["verifyIdToken"]>();
    expect(await createFirebaseTokenVerifier({ verifyIdToken }).verifyIdToken(token)).toBeNull();
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("rejects malformed decoded identity", async () => {
    const verifier = createFirebaseTokenVerifier({
      async verifyIdToken() {
        return { ...claims(), uid: "" };
      },
    });

    expect(await verifier.verifyIdToken("token")).toBeNull();
  });

  it("returns a safe temporary failure without exposing or logging provider details", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const verifier = createFirebaseTokenVerifier({
      async verifyIdToken() {
        throw denied(AuthErrorCode.INTERNAL_ERROR);
      },
    });

    const response = await createTestApp({ tokenVerifier: verifier }).request(
      "/api/v1/auth/session",
      {
        headers: authHeaders("sensitive-token"),
      },
    );

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toMatchObject({ error: { code: "AUTH_UNAVAILABLE" } });
    const output = JSON.stringify([body, warn.mock.calls, error.mock.calls]);
    expect(output).not.toContain("provider-secret");
    expect(output).not.toContain("sensitive-token");
  });

  it("sanitizes unexpected SDK failures", async () => {
    const verifier = createFirebaseTokenVerifier({
      async verifyIdToken() {
        throw new Error("private-provider-error");
      },
    });

    await expect(verifier.verifyIdToken("token")).rejects.toMatchObject({
      status: 503,
      code: "AUTH_UNAVAILABLE",
    });
    await expect(verifier.verifyIdToken("token")).rejects.not.toThrow("private-provider-error");
  });
});
