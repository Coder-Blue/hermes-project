import { randomBytes } from "node:crypto";
import type { Clock } from "../types/runtime.js";
import type { SfuTokenGrant, SfuTokenIssueInput, SfuTokenIssuer } from "../types/services.js";

export type { SfuTokenGrant, SfuTokenIssueInput, SfuTokenIssuer };

export const DEFAULT_SFU_TOKEN_TTL_SECONDS = 300;
export const MIN_SFU_TOKEN_TTL_SECONDS = 30;
export const MAX_SFU_TOKEN_TTL_SECONDS = 900;

export type DevSfuTokenIssuerOptions = {
  clock: Clock;
  defaultTtlSeconds?: number | undefined;
};

function clampSfuTtlSeconds(ttlSeconds: number): number {
  if (!Number.isFinite(ttlSeconds)) {
    return DEFAULT_SFU_TOKEN_TTL_SECONDS;
  }

  return Math.min(
    Math.max(Math.trunc(ttlSeconds), MIN_SFU_TOKEN_TTL_SECONDS),
    MAX_SFU_TOKEN_TTL_SECONDS,
  );
}

/**
 * Development SFU token issuer.
 * Returns an opaque random token with no embedded room/user identifiers and
 * explicitly marks `verifiable: false`. Must be replaced by a signed provider
 * adapter (e.g. LiveKit or Cloudflare Calls) before media launch.
 */
export function createDevSfuTokenIssuer(options: DevSfuTokenIssuerOptions): SfuTokenIssuer {
  const defaultTtl = clampSfuTtlSeconds(options.defaultTtlSeconds ?? DEFAULT_SFU_TOKEN_TTL_SECONDS);

  return {
    provider: "development",
    verifiable: false,

    async issueRoomToken(input: SfuTokenIssueInput): Promise<SfuTokenGrant> {
      const ttlSeconds = clampSfuTtlSeconds(input.ttlSeconds ?? defaultTtl);
      const nowMs = options.clock().getTime();
      const expiresAt = new Date(nowMs + ttlSeconds * 1_000).toISOString();
      const token = randomBytes(32).toString("base64url");

      return {
        token,
        expiresAt,
        ttlSeconds,
        provider: "development",
        verifiable: false,
      };
    },
  };
}
