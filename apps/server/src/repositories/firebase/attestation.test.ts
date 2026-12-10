import { describe, expect, it } from "vitest";

import { createAppAttestation } from "./attestation.js";

describe("Firebase App Check adapter", () => {
  it("verifies the configured app allowlist and rejects provider failures safely", async () => {
    const verifier = createAppAttestation({
      async verifyToken() {
        return {
          appId: "registered-app",
          token: {
            app_id: "registered-app",
            sub: "registered-app",
            aud: ["project"],
            iss: "issuer",
            exp: 2,
            iat: 1,
          },
        };
      },
    });

    expect(await verifier.verify("token", ["registered-app"])).toBe("registered-app");
    await expect(verifier.verify("token", ["another-app"])).rejects.toMatchObject({
      code: "APP_CHECK_INVALID",
    });

    const failing = createAppAttestation({
      async verifyToken() {
        throw new Error("private-provider-error");
      },
    });

    await expect(failing.verify("token", ["registered-app"])).rejects.toMatchObject({
      code: "APP_CHECK_INVALID",
      message: "Không thể xác minh ứng dụng.",
    });
  });
});
