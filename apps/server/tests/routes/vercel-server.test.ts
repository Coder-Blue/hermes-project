import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { createNodeServer } from "../../src/node-server.js";

describe("Vercel server entry", () => {
  it("creates a non-listening HTTP server that serves the Hono app", async () => {
    const server = createNodeServer({
      NODE_ENV: "development",
      ALLOW_DEV_AUTH: "true",
      PERSISTENCE: "memory",
    });

    expect(server.listening).toBe(false);

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });

    try {
      // SAFETY: the server listened on TCP port 0 above, so address() returns AddressInfo.
      const address = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${address.port}/health`);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        status: "ok",
        service: "hermes-server",
      });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);

            return;
          }

          resolve();
        });
      });
    }
  });

  it("exports a non-listening server from the Vercel function entry", async () => {
    const module = await import("../../api/server.js");

    expect(module.default.listening).toBe(false);
  });
});
