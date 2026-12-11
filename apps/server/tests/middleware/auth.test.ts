import { describe, expect, it } from "vitest";
import type { TokenVerifier } from "../../src/domain/auth.js";
import { authHeaders, createTestApp } from "../support/helpers.js";

describe("auth middleware", () => {
  it("returns 503 when no verifier is configured", async () => {
    const response = await createTestApp({ allowDevAuth: false }).request("/api/v1/auth/session", {
      headers: authHeaders("dev-alice"),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: { code: "AUTH_NOT_CONFIGURED" },
    });
  });

  it("rejects a missing or malformed bearer token", async () => {
    const app = createTestApp();
    const missing = await app.request("/api/v1/auth/session");

    const malformed = await app.request("/api/v1/auth/session", {
      headers: { Authorization: "Basic abc" },
    });

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(await missing.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("rejects an unknown dev token", async () => {
    const response = await createTestApp().request("/api/v1/auth/session", {
      headers: authHeaders("not-a-dev-token"),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("accepts a dev token and exposes the principal", async () => {
    const response = await createTestApp().request("/api/v1/auth/session", {
      headers: authHeaders("dev-alice"),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: {
        id: "alice",
        email: null,
        phoneNumber: null,
        signInProvider: "dev",
        displayName: null,
        isAgeVerified: false,
        isSuspended: false,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      },
      needsAgeVerification: true,
    });
  });

  it("rejects a verifier result without a usable uid", async () => {
    const tokenVerifier: TokenVerifier = {
      async verifyIdToken() {
        return {
          uid: "   ",
          email: null,
          phoneNumber: null,
          signInProvider: "test",
        };
      },
    };

    const response = await createTestApp({ tokenVerifier }).request("/api/v1/auth/session", {
      headers: authHeaders("issued-token"),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("uses an injected token verifier", async () => {
    const tokenVerifier: TokenVerifier = {
      async verifyIdToken(idToken: string) {
        if (idToken !== "issued-token") {
          return null;
        }

        return {
          uid: "user-123",
          email: "alice@example.com",
          phoneNumber: null,
          signInProvider: "password",
        };
      },
    };

    const app = createTestApp({ tokenVerifier });

    const accepted = await app.request("/api/v1/auth/session", {
      headers: authHeaders("issued-token"),
    });

    const rejected = await app.request("/api/v1/auth/session", {
      headers: authHeaders("other-token"),
    });

    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toMatchObject({ user: { id: "user-123" } });
    expect(rejected.status).toBe(401);
  });
});
