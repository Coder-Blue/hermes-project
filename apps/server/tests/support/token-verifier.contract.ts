import { beforeAll, describe, expect, it } from "vitest";
import type { AuthPrincipal, TokenVerifier } from "../../src/domain/auth.js";

export type TokenVerifierFixture = {
  verifier: TokenVerifier;
  principal: AuthPrincipal;
  validToken: string;
  invalidToken: string;
  expiredToken: string;
  revokedToken: string;
};

export function runTokenVerifierContractTests(
  name: string,
  createFixture: () => TokenVerifierFixture | Promise<TokenVerifierFixture>,
): void {
  describe(`${name} contract`, () => {
    let fixture: TokenVerifierFixture;

    beforeAll(async () => {
      fixture = await createFixture();
    });

    it("maps a valid token to the public authentication principal", async () => {
      expect(await fixture.verifier.verifyIdToken(fixture.validToken)).toEqual(fixture.principal);
    });

    it("rejects an invalid token", async () => {
      expect(await fixture.verifier.verifyIdToken(fixture.invalidToken)).toBeNull();
    });

    it("rejects an expired token", async () => {
      expect(await fixture.verifier.verifyIdToken(fixture.expiredToken)).toBeNull();
    });

    it("rejects a revoked token", async () => {
      expect(await fixture.verifier.verifyIdToken(fixture.revokedToken)).toBeNull();
    });
  });
}
