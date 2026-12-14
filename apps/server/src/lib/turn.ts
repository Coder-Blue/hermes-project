import { createHmac } from "node:crypto";
import * as v from "valibot";
import { appError } from "./app-error.js";

export type TurnProvider = "coturn" | "cloudflare" | "stun";

export type TurnConfig = {
  provider: TurnProvider;
  turnUrls: string[];
  stunUrls: string[];
  secret: string | null;
  cloudflareKeyId: string | null;
  cloudflareApiToken: string | null;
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

const CLOUDFLARE_TURN_URL =
  "https://rtc.live.cloudflare.com/v1/turn/keys/{keyId}/credentials/generate-ice-servers";

const TurnUrlSchema = v.pipe(
  v.string(),
  v.regex(/^turns?:[a-z0-9.-]+(?::[1-9][0-9]{0,4})?(?:\?transport=(?:udp|tcp))?$/iu),
);

const StunUrlSchema = v.pipe(v.string(), v.regex(/^stun:[a-z0-9.-]+(?::[1-9][0-9]{0,4})?$/iu));

const CloudflareIceServersSchema = v.object({
  iceServers: v.array(
    v.object({
      urls: v.array(v.string()),
      username: v.optional(v.string()),
      credential: v.optional(v.string()),
    }),
  ),
});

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
  TURN_PROVIDER?: string | undefined;
  TURN_URLS?: string | undefined;
  TURN_SECRET?: string | undefined;
  TURN_TTL_SECONDS?: string | undefined;
  STUN_URLS?: string | undefined;
  TURN_KEY_ID?: string | undefined;
  TURN_KEY_API_TOKEN?: string | undefined;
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
  const cloudflareKeyId = source.TURN_KEY_ID?.trim() ?? "";
  const cloudflareApiToken = source.TURN_KEY_API_TOKEN?.trim() ?? "";
  const provider = source.TURN_PROVIDER?.trim().toLowerCase() ?? "auto";
  const hasCloudflare = cloudflareKeyId.length > 0 || cloudflareApiToken.length > 0;

  if (provider === "cloudflare" || (provider === "auto" && hasCloudflare)) {
    if (cloudflareKeyId.length === 0 || cloudflareApiToken.length === 0) {
      throw appError(503, "TURN_NOT_CONFIGURED", "Cấu hình Cloudflare TURN chưa đầy đủ.");
    }

    return {
      provider: "cloudflare",
      turnUrls: [],
      stunUrls: resolvedStunUrls,
      secret: null,
      cloudflareKeyId,
      cloudflareApiToken,
      ttlSeconds,
    };
  }

  if (provider !== "auto" && provider !== "coturn" && provider !== "stun") {
    throw appError(503, "TURN_NOT_CONFIGURED", "Nhà cung cấp TURN chưa hợp lệ.");
  }

  if (provider === "stun" || (turnUrls.length === 0 && secret.length === 0)) {
    return {
      provider: "stun",
      turnUrls: [],
      stunUrls: resolvedStunUrls,
      secret: null,
      cloudflareKeyId: null,
      cloudflareApiToken: null,
      ttlSeconds,
    };
  }

  if (turnUrls.length === 0 || secret.length < 32) {
    throw appError(503, "TURN_NOT_CONFIGURED", "Cấu hình máy chủ TURN chưa đầy đủ.");
  }

  return {
    provider: "coturn",
    turnUrls,
    stunUrls: resolvedStunUrls,
    secret,
    cloudflareKeyId: null,
    cloudflareApiToken: null,
    ttlSeconds,
  };
}

export async function createIceServers(
  config: TurnConfig,
  userId: string,
  now: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<IceServersResponse> {
  if (config.provider === "cloudflare") {
    return await createCloudflareIceServers(config, now, fetchImpl);
  }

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

async function createCloudflareIceServers(
  config: TurnConfig,
  now: Date,
  fetchImpl: typeof fetch,
): Promise<IceServersResponse> {
  if (config.cloudflareKeyId === null || config.cloudflareApiToken === null) {
    throw appError(503, "TURN_NOT_CONFIGURED", "Cấu hình Cloudflare TURN chưa đầy đủ.");
  }

  const endpoint = CLOUDFLARE_TURN_URL.replace(
    "{keyId}",
    encodeURIComponent(config.cloudflareKeyId),
  );

  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.cloudflareApiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ttl: config.ttlSeconds }),
  });

  if (!response.ok) {
    throw appError(503, "TURN_UNAVAILABLE", "Không thể tạo thông tin kết nối TURN.");
  }

  const parsed = v.safeParse(CloudflareIceServersSchema, await response.json());

  if (!parsed.success) {
    throw appError(503, "TURN_UNAVAILABLE", "Máy chủ TURN trả về dữ liệu không hợp lệ.");
  }

  return {
    iceServers: parsed.output.iceServers.map((server) => {
      const iceServer: IceServer = { urls: server.urls };

      if (server.username !== undefined) {
        iceServer.username = server.username;
      }

      if (server.credential !== undefined) {
        iceServer.credential = server.credential;
      }

      return iceServer;
    }),
    ttlSeconds: config.ttlSeconds,
    expiresAt: new Date(
      (Math.floor(now.getTime() / 1_000) + config.ttlSeconds) * 1_000,
    ).toISOString(),
  };
}

export { DEFAULT_STUN_URLS, DEFAULT_TTL_SECONDS };
