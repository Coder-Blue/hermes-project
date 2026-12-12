import { describe, expect, it } from "vitest";
import { loadLiveKitConfig } from "../../src/lib/livekit-env.js";

const valid = {
  LIVEKIT_URL: "wss://hermes-test.livekit.cloud",
  LIVEKIT_API_KEY: "APIexamplekey",
  LIVEKIT_API_SECRET: "test-only-secret-at-least-thirty-two-characters",
};

describe("LiveKit Cloud environment boundary", () => {
  it("stays disabled when no provider values are set", () => {
    expect(loadLiveKitConfig({})).toBeNull();
    expect(
      loadLiveKitConfig({ LIVEKIT_URL: "", LIVEKIT_API_KEY: "", LIVEKIT_API_SECRET: "" }),
    ).toBeNull();
  });

  it("loads the complete server-only configuration and normalizes the public URL", () => {
    expect(loadLiveKitConfig({ ...valid, LIVEKIT_URL: `${valid.LIVEKIT_URL}/` })).toEqual({
      url: valid.LIVEKIT_URL,
      apiKey: valid.LIVEKIT_API_KEY,
      apiSecret: valid.LIVEKIT_API_SECRET,
    });
  });

  it.each([
    { LIVEKIT_URL: valid.LIVEKIT_URL },
    { ...valid, LIVEKIT_API_SECRET: "short" },
    { ...valid, LIVEKIT_API_KEY: "key\nheader" },
    { ...valid, LIVEKIT_URL: "ws://hermes-test.livekit.cloud" },
    { ...valid, LIVEKIT_URL: "wss://evil.example" },
    { ...valid, LIVEKIT_URL: "wss://hermes-test.livekit.cloud.evil.example" },
    { ...valid, LIVEKIT_URL: "wss://user:secret@hermes-test.livekit.cloud" },
    { ...valid, LIVEKIT_URL: "wss://hermes-test.livekit.cloud/path?secret=value" },
  ])("rejects partial or unsafe configuration without exposing secrets", (source) => {
    expect(() => loadLiveKitConfig(source)).toThrow(
      expect.objectContaining({ code: "LIVEKIT_NOT_CONFIGURED", status: 503 }),
    );
    expect(() => loadLiveKitConfig(source)).not.toThrow(valid.LIVEKIT_API_SECRET);
  });
});
