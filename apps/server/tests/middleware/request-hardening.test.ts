import { describe, expect, it } from "vitest";
import { createTestApp } from "../support/helpers.js";

describe("HTTP perimeter hardening (M9.1)", () => {
  it("sets standard security headers on responses", async () => {
    const response = await createTestApp().request("/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("rejects non-JSON Content-Type on mutating API requests with 415", async () => {
    const app = createTestApp();

    const response = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: {
        Authorization: "Bearer dev-user-1",
        "Content-Type": "text/plain",
        "X-Request-Id": "req-415-text",
      },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Minh" }),
    });

    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({
      error: {
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "Máy chủ chỉ chấp nhận định dạng dữ liệu application/json.",
        requestId: "req-415-text",
      },
    });
  });

  it("rejects requests carrying a body without Content-Type with 415", async () => {
    const app = createTestApp();

    const response = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: {
        Authorization: "Bearer dev-user-1",
        "X-Request-Id": "req-415-missing",
      },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Minh" }),
    });

    expect(response.status).toBe(415);
    expect(await response.json()).toMatchObject({
      error: {
        code: "UNSUPPORTED_MEDIA_TYPE",
        requestId: "req-415-missing",
      },
    });
  });

  it("allows JSON Content-Type with charset parameter", async () => {
    const app = createTestApp();

    const response = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: {
        Authorization: "Bearer dev-user-1",
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: "Minh Anh" }),
    });

    expect(response.status).toBe(200);
  });

  it("rejects oversized request bodies with 413 PAYLOAD_TOO_LARGE", async () => {
    const app = createTestApp({ maxBodyBytes: 128 });
    const oversizedName = "A".repeat(256);

    const response = await app.request("/api/v1/auth/verify-age", {
      method: "POST",
      headers: {
        Authorization: "Bearer dev-user-1",
        "Content-Type": "application/json",
        "X-Request-Id": "req-413",
      },
      body: JSON.stringify({ birthDate: "2000-01-01", displayName: oversizedName }),
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Kích thước dữ liệu gửi lên vượt quá giới hạn cho phép.",
        requestId: "req-413",
      },
    });
  });
});
