import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { Room, RoomServiceClient } from "livekit-server-sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");

const PRIVATE_KEY_MARKERS = [
  ["BEGIN", "PRIVATE", "KEY"].join(" "),
  ["BEGIN", "RSA", "PRIVATE", "KEY"].join(" "),
  ["BEGIN", "EC", "PRIVATE", "KEY"].join(" "),
];

const CREDENTIAL_NAMES =
  "LIVEKIT_API_SECRET|LIVEKIT_API_KEY|FIREBASE_PRIVATE_KEY|FIREBASE_CLIENT_EMAIL";

const QUOTED_CREDENTIAL = new RegExp(`\\b(?:${CREDENTIAL_NAMES})\\s*[:=]\\s*["'][^"']{8,}["']`);
const ENV_CREDENTIAL = new RegExp(`^(?:${CREDENTIAL_NAMES})=[^\\s#]+`, "m");

function listFiles(dir: string, extensions: readonly string[]): string[] {
  const results: string[] = [];

  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry === "bin" || entry === "obj") {
      continue;
    }

    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      results.push(...listFiles(fullPath, extensions));
      continue;
    }

    if (extensions.some((ext) => entry.endsWith(ext))) {
      results.push(fullPath);
    }
  }

  return results;
}

function findSecretFindings(filePath: string): string[] {
  const content = readFileSync(filePath, "utf8");
  const findings = PRIVATE_KEY_MARKERS.filter((marker) => content.includes(marker));

  if (QUOTED_CREDENTIAL.test(content)) {
    findings.push("hardcoded credential assignment");
  }

  if (basename(filePath).startsWith(".env") && ENV_CREDENTIAL.test(content)) {
    findings.push("non-empty credential in an env file");
  }

  return findings;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("F10 staging secret audit and smoke readiness", () => {
  it("detects planted private-key and hardcoded credential values", () => {
    const fixtureDir = mkdtempSync(join(tmpdir(), "hermes-secret-audit-"));
    const envPath = join(fixtureDir, ".env.leak");
    const keyPath = join(fixtureDir, "leak.ts");

    writeFileSync(envPath, `LIVEKIT_API_SECRET=${"x".repeat(40)}\n`);
    writeFileSync(keyPath, `const key = "${PRIVATE_KEY_MARKERS[0]}";\n`);

    try {
      expect(findSecretFindings(envPath)).toEqual(["non-empty credential in an env file"]);
      expect(findSecretFindings(keyPath)).toEqual([PRIVATE_KEY_MARKERS[0]]);
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
    }
  });

  it("keeps private keys, LiveKit secrets, and Firebase Admin credentials out of production source, the client, docs, config, and example env files", () => {
    const auditedFiles = [
      ...listFiles(join(REPO_ROOT, "apps/server/src"), [".ts"]),
      ...listFiles(join(REPO_ROOT, "apps/client"), [".cs", ".csproj"]),
      ...listFiles(join(REPO_ROOT, "docs"), [".md"]),
      ...listFiles(join(REPO_ROOT, ".github/workflows"), [".yml"]),
      ...[
        ".firebaserc",
        "firebase.json",
        "firestore.indexes.json",
        "firestore.rules",
        "database.rules.json",
        "package.json",
      ].map((file) => join(REPO_ROOT, file)),
      join(REPO_ROOT, "apps/server/.env.example"),
      join(REPO_ROOT, "apps/server/.env.emulator.example"),
    ];

    for (const filePath of auditedFiles) {
      expect(findSecretFindings(filePath), filePath).toEqual([]);
    }

    const clientFiles = auditedFiles.filter((filePath) =>
      filePath.includes(join(REPO_ROOT, "apps/client")),
    );

    for (const filePath of clientFiles) {
      const content = readFileSync(filePath, "utf8");
      expect(content, filePath).not.toContain("LIVEKIT_API_SECRET");
      expect(content, filePath).not.toContain("FIREBASE_PRIVATE_KEY");
    }

    const envExample = readFileSync(join(REPO_ROOT, "apps/server/.env.example"), "utf8");
    expect(envExample).toContain("LIVEKIT_URL=");
    expect(envExample).toContain("LIVEKIT_API_KEY=");
    expect(envExample).toContain("LIVEKIT_API_SECRET=");
    expect(envExample).not.toMatch(/^LIVEKIT_API_SECRET=\S+/m);
  });

  it("runs a production-mode HTTP smoke flow without leaking secrets, tokens, or message bodies to logs or responses", async () => {
    const capturedLogs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => {
      capturedLogs.push(line);
    });
    vi.spyOn(console, "warn").mockImplementation((line: string) => {
      capturedLogs.push(line);
    });
    vi.spyOn(console, "error").mockImplementation((line: string) => {
      capturedLogs.push(line);
    });
    vi.spyOn(RoomServiceClient.prototype, "createRoom").mockImplementation(
      async (options) => new Room({ name: options.name, maxParticipants: 5 }),
    );
    vi.spyOn(RoomServiceClient.prototype, "removeParticipant").mockResolvedValue(undefined);
    vi.spyOn(RoomServiceClient.prototype, "deleteRoom").mockResolvedValue(undefined);

    const livekitSecret = "staging-smoke-livekit-secret-minimum-32-chars";
    const aliceToken = "jwt-staging-alice-secret-token";
    const bobToken = "jwt-staging-bob-secret-token";
    const privateMessageText = "Tin nhan rieng tu khong duoc vao log";
    let seq = 0;

    const app = createApp({
      envSource: {
        NODE_ENV: "production",
        ALLOW_DEV_AUTH: "false",
        DECISION_WINDOW_SECONDS: "900",
        LIVEKIT_URL: "wss://hermes-test.livekit.cloud",
        LIVEKIT_API_KEY: "API_STAGING_SMOKE_KEY",
        LIVEKIT_API_SECRET: livekitSecret,
      },
      tokenVerifier: {
        async verifyIdToken(token: string) {
          if (token === aliceToken) {
            return { uid: "alice", email: null, phoneNumber: null, signInProvider: "password" };
          }

          if (token === bobToken) {
            return { uid: "bob", email: null, phoneNumber: null, signInProvider: "password" };
          }

          return null;
        },
      },
      clock: () => new Date("2026-12-13T10:00:00.000Z"),
      idGenerator: () => `smoke-id-${++seq}`,
    });

    const responsesText: string[] = [];

    async function callApi(path: string, token: string, method = "GET", body?: string) {
      const headers = new Headers({
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `idem-${++seq}`,
      });

      const res = await app.request(path, { method, headers, body: body ?? null });
      responsesText.push(await res.clone().text());

      return res;
    }

    expect((await callApi("/api/v1/auth/session", aliceToken)).status).toBe(200);
    expect((await callApi("/api/v1/auth/session", bobToken)).status).toBe(200);
    expect(
      (
        await callApi(
          "/api/v1/auth/verify-age",
          aliceToken,
          "POST",
          JSON.stringify({ birthDate: "1999-05-01", displayName: "Minh Anh" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await callApi(
          "/api/v1/auth/verify-age",
          bobToken,
          "POST",
          JSON.stringify({ birthDate: "1998-06-01", displayName: "Hoang Nam" }),
        )
      ).status,
    ).toBe(200);

    expect(
      (
        await callApi(
          "/api/v1/spark/queue",
          aliceToken,
          "POST",
          JSON.stringify({ dateMode: false }),
        )
      ).status,
    ).toBe(200);

    const matchRes = await callApi(
      "/api/v1/spark/queue",
      bobToken,
      "POST",
      JSON.stringify({ dateMode: false }),
    );

    expect(matchRes.status).toBe(200);
    const matchJson: { session: { id: string } } = await matchRes.json();

    expect(
      (await callApi(`/api/v1/spark/sessions/${matchJson.session.id}/end`, aliceToken, "POST"))
        .status,
    ).toBe(200);
    expect(
      (
        await callApi(
          `/api/v1/spark/sessions/${matchJson.session.id}/decision`,
          aliceToken,
          "POST",
          JSON.stringify({ decision: "accept" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await callApi(
          `/api/v1/spark/sessions/${matchJson.session.id}/decision`,
          bobToken,
          "POST",
          JSON.stringify({ decision: "accept" }),
        )
      ).status,
    ).toBe(200);

    expect(
      (
        await callApi(
          "/api/v1/conversations/conv_alice:bob/messages",
          aliceToken,
          "POST",
          JSON.stringify({ body: privateMessageText }),
        )
      ).status,
    ).toBe(201);

    const roomRes = await callApi(
      "/api/v1/rooms",
      aliceToken,
      "POST",
      JSON.stringify({ title: "Phong Staging" }),
    );

    expect(roomRes.status).toBe(201);
    const roomJson: { room: { id: string } } = await roomRes.json();
    expect(
      (await callApi(`/api/v1/rooms/${roomJson.room.id}/sfu-token`, aliceToken, "POST")).status,
    ).toBe(200);

    const joinedLogs = capturedLogs.join("\n");
    expect(joinedLogs).toContain("http.request.completed");
    expect(joinedLogs).not.toContain(livekitSecret);
    expect(joinedLogs).not.toContain(aliceToken);
    expect(joinedLogs).not.toContain(bobToken);
    expect(joinedLogs).not.toContain(privateMessageText);
    expect(joinedLogs).not.toContain("1999-05-01");

    const joinedResponses = responsesText.join("\n");
    expect(joinedResponses).not.toContain(livekitSecret);
    expect(joinedResponses).not.toContain("1999-05-01");
    expect(joinedResponses).not.toContain("1998-06-01");
  });
});
