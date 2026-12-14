import { createHmac } from "node:crypto";
import * as v from "valibot";
import { appError } from "./app-error.js";

export type TurnConfig = {
  turnUrls: string[];
  stunUrls: string[];
  secret: string | null;
  ttlSeconds: number;
};

export type IceServer = {
  urls: string[];
  username?: string;
  credential?: string;
};

export type IceServersResponse = {
  iceServers: IceServer[];
  ttlSeconds: number;
  expiresAt: string;
};

const DEFAULT_STUN_URLS = ["stun:stun.l.google.com:19302"];
const DEFAULT_TTL_SECONDS = 300;
const MIN_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 3_600;

const TurnUrlSchema = v.pipe(
  v.string(),
  v.regex(/^turns?:[a-z0-9.-]+(?::[1-9][0-9]{0,4})?(?:\?transport=(?:udp|tcp))?$/iu),
);

const StunUrlSchema = v.pipe(v.string(), v.regex(/^stun:[a-z0-9.-]+(?::[1-9][0-9]{0,4})?$/iu));

function parseUrlList(raw: string | undefined, isValid: (value: string) => boolean): string[] {
  if (raw === undefined || raw.trim().length === 0) {
    return [];
  }

  const values = raw
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  if (values.length === 0) {
    return [];
  }

  for (const value of values) {
    if (!isValid(value)) {
      throw appError(503, "TURN_NOT_CONFIGURED", "Cấu hình máy chủ TURN chưa hợp lệ.");
    }
  }

  return [...new Set(values)];
}

function parseTtl(raw: string | undefined): number {
  if (raw === undefined || raw.trim().length === 0) {
    return DEFAULT_TTL_SECONDS;
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value < MIN_TTL_SECONDS || value > MAX_TTL_SECONDS) {
    throw appError(503, "TURN_NOT_CONFIGURED", "Cấu hình thời hạn TURN chưa hợp lệ.");
  }

  return value;
}

export function loadTurnConfig(source: {
  TURN_URLS?: string | undefined;
  TURN_SECRET?: string | undefined;
  TURN_TTL_SECONDS?: string | undefined;
  STUN_URLS?: string | undefined;
}): TurnConfig {
  const turnUrls = parseUrlList(
    source.TURN_URLS,
    (value) => v.safeParse(TurnUrlSchema, value).success,
  );

  const stunUrls = parseUrlList(
    source.STUN_URLS,
    (value) => v.safeParse(StunUrlSchema, value).success,
  );

  const secret = source.TURN_SECRET?.trim() ?? "";
  const ttlSeconds = parseTtl(source.TURN_TTL_SECONDS);
  const resolvedStunUrls = stunUrls.length === 0 ? [...DEFAULT_STUN_URLS] : stunUrls;

  if (turnUrls.length === 0 && secret.length === 0) {
    return {
      turnUrls: [],
      stunUrls: resolvedStunUrls,
      secret: null,
      ttlSeconds,
    };
  }

  if (turnUrls.length === 0 || secret.length < 32) {
    throw appError(503, "TURN_NOT_CONFIGURED", "Cấu hình máy chủ TURN chưa đầy đủ.");
  }

  return {
    turnUrls,
    stunUrls: resolvedStunUrls,
    secret,
    ttlSeconds,
  };
}

export function createIceServers(
  config: TurnConfig,
  userId: string,
  now: Date,
): IceServersResponse {
  const iceServers: IceServer[] = [];

  if (config.stunUrls.length > 0) {
    iceServers.push({ urls: config.stunUrls });
  }

  if (config.turnUrls.length > 0 && config.secret !== null) {
    const expiresAtSeconds = Math.floor(now.getTime() / 1_000) + config.ttlSeconds;
    const username = `${expiresAtSeconds}:${userId}`;
    const credential = createHmac("sha1", config.secret).update(username).digest("base64");

    iceServers.push({
      urls: config.turnUrls,
      username,
      credential,
    });
  }

  return {
    iceServers,
    ttlSeconds: config.ttlSeconds,
    expiresAt: new Date(
      (Math.floor(now.getTime() / 1_000) + config.ttlSeconds) * 1_000,
    ).toISOString(),
  };
}

export { DEFAULT_STUN_URLS, DEFAULT_TTL_SECONDS };
