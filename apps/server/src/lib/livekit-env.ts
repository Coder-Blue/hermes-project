import * as v from "valibot";
import { LiveKitEnvironmentSchema } from "../schemas/livekit-env.schema.js";
import type { EnvSource } from "../types/runtime.js";
import { appError } from "./app-error.js";

export function loadLiveKitConfig(
  source: Pick<EnvSource, "LIVEKIT_URL" | "LIVEKIT_API_KEY" | "LIVEKIT_API_SECRET">,
) {
  const values = [source.LIVEKIT_URL, source.LIVEKIT_API_KEY, source.LIVEKIT_API_SECRET];

  if (values.every((value) => value === undefined || value.trim() === "")) {
    return null;
  }

  const parsed = v.safeParse(LiveKitEnvironmentSchema, source);

  if (!parsed.success) {
    throw appError(503, "LIVEKIT_NOT_CONFIGURED", "Cấu hình dịch vụ gọi nhóm chưa hợp lệ.");
  }

  return {
    url: parsed.output.LIVEKIT_URL.replace(/\/$/, ""),
    apiKey: parsed.output.LIVEKIT_API_KEY,
    apiSecret: parsed.output.LIVEKIT_API_SECRET,
  };
}
