import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "../../src/lib/logger.js";

function lastConsoleLine(spy: ReturnType<typeof vi.spyOn>): string {
  const call = spy.mock.calls.at(-1);

  return String(call?.[0] ?? "");
}

describe("structured logger redaction", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("redacts bearer tokens and SFU tokens from error messages and stacks", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("request failed with Bearer abc.def.ghi and sfu_secret-token");

    logger.error("test.failed", { code: "TEST_FAILED", error });

    const line = lastConsoleLine(errorSpy);

    expect(line).toContain("Bearer [REDACTED]");
    expect(line).toContain("[REDACTED_SFU_TOKEN]");
    expect(line).not.toContain("abc.def.ghi");
    expect(line).not.toContain("sfu_secret-token");
  });

  it("redacts the same tokens when an error is attached to a warning", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = new Error("send failed with Bearer warn.token.value");

    logger.warn("ws.send.failed", { code: "WS_SEND_FAILED", error });

    const line = lastConsoleLine(warnSpy);

    expect(line).toContain('"errorName":"Error"');
    expect(line).toContain("Bearer [REDACTED]");
    expect(line).not.toContain("warn.token.value");
  });

  it("writes error fields only when the value is an Error", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    logger.error("test.failed", { code: "TEST_FAILED", error: "plain string" });

    const line = lastConsoleLine(errorSpy);

    expect(line).toContain('"code":"TEST_FAILED"');
    expect(line).not.toContain("errorName");
    expect(line).not.toContain("plain string");
  });
});
