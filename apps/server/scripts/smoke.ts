import * as v from "valibot";

type Check = {
  name: string;
  status: number;
  ok: boolean;
  detail?: string | undefined;
};

const SessionSchema = v.object({
  needsAgeVerification: v.optional(v.boolean()),
  user: v.optional(v.object({ isAgeVerified: v.optional(v.boolean()) })),
});

const RoomSchema = v.object({
  room: v.optional(v.object({ id: v.optional(v.string()) })),
});

const QueueSchema = v.object({
  status: v.optional(v.string()),
  session: v.optional(v.object({ id: v.optional(v.string()) })),
  entry: v.optional(v.object({ userId: v.optional(v.string()) })),
});

const baseUrl = (process.env.SMOKE_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const token = process.env.SMOKE_TOKEN ?? "";
const birthDate = process.env.SMOKE_BIRTH_DATE ?? "1999-05-01";
const displayName = process.env.SMOKE_DISPLAY_NAME ?? "Hermes Smoke";

if (token.length === 0) {
  console.error("SMOKE_TOKEN is required. Use a Firebase ID token or dev-<uid> locally.");
  process.exit(2);
}

const checks: Check[] = [];

function record(name: string, status: number, detail?: string): void {
  checks.push({ name, status, ok: status >= 200 && status < 300, detail });
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
}

async function expectStatus(name: string, path: string, init: RequestInit = {}): Promise<Response> {
  const response = await call(path, init);

  record(name, response.status);

  return response;
}

async function main(): Promise<void> {
  const health = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(10_000) });

  record("health", health.status);

  const ready = await fetch(`${baseUrl}/ready`, { signal: AbortSignal.timeout(10_000) });

  record("ready", ready.status);

  const sessionResponse = await expectStatus("auth.session", "/api/v1/auth/session");
  const session = v.parse(SessionSchema, await sessionResponse.json());

  if (session.needsAgeVerification === true) {
    await expectStatus("auth.verify-age", "/api/v1/auth/verify-age", {
      method: "POST",
      body: JSON.stringify({ birthDate, displayName }),
    });
  }

  await expectStatus("profile.get", "/api/v1/profile");
  await expectStatus("profile.patch", "/api/v1/profile", {
    method: "PATCH",
    body: JSON.stringify({ bio: "Hermes smoke check" }),
  });

  await expectStatus("friends.list", "/api/v1/friends");
  await expectStatus("friends.presence", "/api/v1/friends/presence");
  await expectStatus("conversations.list", "/api/v1/conversations");

  const roomResponse = await expectStatus("rooms.create", "/api/v1/rooms", {
    method: "POST",
    body: JSON.stringify({ title: "Hermes smoke room", maxParticipants: 3 }),
  });

  if (roomResponse.status === 201) {
    const room = v.parse(RoomSchema, await roomResponse.json());
    const roomId = room.room?.id;

    if (roomId !== undefined && roomId.length > 0) {
      await expectStatus("rooms.get", `/api/v1/rooms/${encodeURIComponent(roomId)}`);
      await expectStatus("rooms.end", `/api/v1/rooms/${encodeURIComponent(roomId)}/end`, {
        method: "POST",
      });
    }
  }

  const queueResponse = await expectStatus("spark.queue.join", "/api/v1/spark/queue", {
    method: "POST",
    body: JSON.stringify({ dateMode: false }),
  });

  if (queueResponse.status === 200) {
    const outcome = v.parse(QueueSchema, await queueResponse.json());

    if (outcome.status === "queued") {
      await expectStatus("spark.queue.leave", "/api/v1/spark/queue", { method: "DELETE" });
    } else if (outcome.session?.id !== undefined) {
      await expectStatus(
        "spark.session.end",
        `/api/v1/spark/sessions/${encodeURIComponent(outcome.session.id)}/end`,
        { method: "POST" },
      );
    }
  }

  const failed = checks.filter((check) => !check.ok);

  const summary = {
    baseUrl,
    checks,
    passed: checks.length - failed.length,
    failed: failed.length,
  };

  console.log(JSON.stringify(summary, null, 2));

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: Error) => {
  console.error(
    JSON.stringify({
      baseUrl,
      error: error.message,
    }),
  );

  process.exitCode = 1;
});
