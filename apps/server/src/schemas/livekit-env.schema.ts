import * as v from "valibot";
import { hasControlCharacter } from "./text.js";

function isLiveKitCloudUrl(value: string): boolean {
  const url = new URL(value);

  return (
    url.protocol === "wss:" &&
    url.hostname.endsWith(".livekit.cloud") &&
    url.username === "" &&
    url.password === "" &&
    url.port === "" &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === ""
  );
}

const CredentialSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(4096),
  v.check((value) => !/\s/u.test(value) && !hasControlCharacter(value)),
);

export const LiveKitEnvironmentSchema = v.object({
  LIVEKIT_URL: v.pipe(v.string(), v.trim(), v.url(), v.check(isLiveKitCloudUrl)),
  LIVEKIT_API_KEY: CredentialSchema,
  LIVEKIT_API_SECRET: v.pipe(CredentialSchema, v.minLength(32)),
});
