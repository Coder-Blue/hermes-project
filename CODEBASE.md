# CODEBASE.md

This document maps the repository as it exists and the boundaries the next
slices must preserve. `TARGET.md` records the product brief; this file records
the implementation.

## Current state

The repository is an initial scaffold:

- `apps/server` is a Hono app with a welcome route, a health route, a local Node
  entry point, and two request-level Vitest tests.
- `apps/client` is the default .NET 10 WinForms shell, formatted with
  `dotnet format` and built with warnings as errors.
- Root tooling provides oxlint, oxfmt, the vendored anti-slop plugin, Lefthook,
  file and emoji checks, and the lint workflows.
- Agent documentation, Graphify wiring, and the shared skill set are installed.

There is no Firebase project, authentication, matchmaking, WebRTC signaling,
chat, or product UI yet. Treat every planned path below as a contract, not as
code that already exists.

## Runtime shape

```text
Windows client (.NET 10 WinForms)
  -> HTTPS JSON: auth, profile, queue, connect, friends, history
  -> WebSocket: queue, presence, signaling, chat events
  -> WebRTC: audio and video, peer-to-peer with TURN fallback
  -> WebView2: camera and microphone media surface

Hono server (Node.js 24)
  -> routes: validate, authorize, call a service
  -> services: orchestrate domain rules, repositories, and realtime
  -> domain: pure state transitions and invariants
  -> repositories: Firebase Firestore durable state, Realtime Database queue and presence
  -> realtime: WebSocket sessions and signaling relay
```

The server owns the state machine. The client may render optimistic UI for
typing and message delivery, but a match, reveal, friendship, or block is only
real after the server confirms it.

## Repository tree

```text
apps/
  client/
    Program.cs
    Form1.cs
    Form1.Designer.cs
    Form1.resx
    client.csproj
    client.slnx
  server/
    src/
      index.ts
      dev.ts
      index.test.ts
    package.json
    tsconfig.json
    pnpm-lock.yaml
docs/
  adr/
    0001-initial-stack.md
    0002-media-surface.md
    0003-firebase-data-platform.md
  DEVELOPMENT.md
  GITHUB.md
  VERIFICATION.md
scripts/
  check-emoji.mjs
  check-lines.mjs
tools/
  oxlint/anti-slop/
.agents/
  agents/
  rules/
  skills/
  workflows/
  mcp_config.json
.codex/
  agents/
  hooks.json
  skills/graphify/
.opencode/
  agents/
  plugins/graphify.js
  skills/graphify/
  opencode.json
```

## Server layers

### `src/routes/`

Thin Hono route modules. Each route validates input, resolves the authenticated
user, calls a service, and maps the result to a response. Route modules do not
contain business rules.

Planned route groups:

| Group     | Responsibility                                             |
| --------- | ---------------------------------------------------------- |
| `auth`    | phone or email challenge, session issue, refresh, revoke   |
| `profile` | profile read and update, avatar upload intent, age gate    |
| `spark`   | join queue, leave queue, current session, reveal, decision |
| `friends` | list, remove, block, unblock, presence                     |
| `chat`    | conversation list, message page, send, read receipt        |
| `reports` | create report, list own reports                            |
| `calls`   | direct call invite, accept, decline, end                   |
| `health`  | readiness and version                                      |

### `src/domain/`

Pure TypeScript. No Hono context, no Firebase Admin SDK, no WebSocket, no
`Date.now`, and no `Math.random`.

Planned modules:

| Module            | Responsibility                                    |
| ----------------- | ------------------------------------------------- |
| `spark-state.ts`  | queue, warm-up, reveal, active, ended transitions |
| `reveal.ts`       | two-sided consent and media gate                  |
| `decision.ts`     | private connect decisions and the mutual rule     |
| `friendship.ts`   | creation, removal, block invariants               |
| `matching.ts`     | eligibility, exclusions, cooldowns, pair history  |
| `moderation.ts`   | report categories, escalation, suspension rules   |
| `conversation.ts` | message ordering, delivery and read state         |
| `clock.ts`        | injected clock and decision windows               |

### `src/services/`

Use cases that combine domain rules with repositories and realtime effects.
Examples: `joinQueue`, `openSpark`, `revealSpark`, `submitDecision`,
`sendMessage`, `blockUser`, `startDirectCall`.

Services are the only layer that writes to repositories or publishes realtime
events. They must be idempotent where a retry is possible.

### `src/repositories/`

Adapters for Firebase. Keep Firestore collection paths, Realtime Database
paths, security-rule assumptions, and emulator setup here, not in routes or
domain. Every repository method takes an explicit Firebase client or
transaction. The Admin SDK is server-only; the Windows client never receives a
service account.

### `src/realtime/`

WebSocket connection registry, presence, queue notifications, signaling relay,
and chat fan-out. Validate every inbound frame with Valibot and authorize it
against the user and Spark session.

### `src/lib/`

Configuration parsing, structured logging, error types, request ids, and shared
validation helpers.

## Client layers

### Current shell

`Program.cs` initializes WinForms and runs `Form1`. `Form1.Designer.cs` is
designer-owned. Do not put product behavior in the designer file.

### Planned layers

| Layer             | Responsibility                                                 |
| ----------------- | -------------------------------------------------------------- |
| `Presentation/`   | Forms, user controls, presenters, view models                  |
| `Application/`    | use cases, command handlers, validation of local input         |
| `Domain/`         | client models and display rules, no network or WinForms types  |
| `Infrastructure/` | typed HTTP clients, WebSocket client, WebView2 bridge, storage |

The media surface is a WebView2 control. The native client owns navigation,
chat, friendship, and settings; the embedded page owns camera and microphone
capture and the WebRTC peer connection. The bridge between them is a narrow,
documented message contract. See `docs/adr/0002-media-surface.md`.

## Data model

Firebase is the primary data platform. Firestore owns durable records;
Realtime Database owns ephemeral queue and presence state; Firebase Auth owns
phone and email identity; Cloud Storage owns avatars. See
`docs/adr/0003-firebase-data-platform.md`.

Planned Firestore collections:

| Collection        | Key fields                                                            |
| ----------------- | --------------------------------------------------------------------- |
| `users`           | id, phone or email hash, age_verified_at, status, created_at          |
| `profiles`        | user_id, display_name, bio, avatar_key, languages, interests          |
| `sessions`        | id, user_id, refresh_hash, device, expires_at, revoked_at             |
| `spark_sessions`  | id, user_a, user_b, state, reveal_a, reveal_b, started_at, ended_at   |
| `spark_decisions` | spark_id, user_id, decision, decided_at                               |
| `friendships`     | id, user_low, user_high, created_at, removed_at                       |
| `blocks`          | blocker_id, blocked_id, created_at                                    |
| `conversations`   | id, friendship_id, last_message_at                                    |
| `messages`        | id, conversation_id, sender_id, body, sent_at, delivered_at, read_at  |
| `reports`         | id, reporter_id, reported_id, spark_id, category, description, status |

Use a canonical ordering for friendship pairs so a pair has one document. Make
friendship creation a transaction with a deterministic document id, not a
check-then-insert race. Keep message history in a subcollection with a stable
ordering field. Add composite indexes for the queries the client actually
runs; do not scan a collection in application code.

Realtime Database paths are limited to queue entries, presence leases, and
short-lived signaling metadata. Durable history never lives there.

## State machines

### Spark

```text
queued -> matched -> warmup -> reveal_pending -> active -> ended
                                  |               |
                                  +-> warmup      +-> ended
any state -> cancelled
```

Rules:

- `matched` requires two eligible users.
- `reveal_pending` requires at least one reveal request.
- `active` requires both reveal consents.
- `ended` is terminal and records who ended and why.
- A reconnect may resume `warmup`, `reveal_pending`, or `active` inside the
  grace window; it may not resume `ended`.

### Connect decision

```text
pending -> accepted
        -> declined
        -> expired
```

A decision is private. The service may publish a friendship event only when
both decisions are `accepted` and the friendship insert succeeds.

## API conventions

- JSON over HTTPS.
- `Authorization: Bearer <access token>` for authenticated routes.
- Request id header accepted and echoed.
- Idempotency key required for decision, message send, block, and call invite.
- Errors use a stable shape:

```json
{
  "error": {
    "code": "SPARK_ALREADY_ACTIVE",
    "message": "Ban dang trong mot cuoc tro chuyen khac.",
    "requestId": "..."
  }
}
```

- User-facing messages are Vietnamese. Codes and logs are English.
- Pagination uses an opaque cursor, not page numbers.

## Testing

Server tests use Vitest and `app.request()` for route behavior. Domain tests are
pure and table-driven. Add a test for every state transition and every refusal
path. When the client test project lands, use xUnit and keep view models free of
WinForms dependencies.

## Known risks

- Firestore document design is the main data risk. Avoid unbounded arrays,
  hot single documents, and collection scans; model messages as a subcollection
  and queue state in Realtime Database.
- Security rules are production code. Deny direct client writes by default and
  cover them with emulator tests before launch.
- WebRTC in a WinForms host is the highest technical risk. The WebView2 media
  surface is the mitigation; validate it in the first vertical slice.
- Serverless platforms may not support long-lived WebSocket signaling. Choose a
  runtime that does, or move signaling to a dedicated service. See
  `docs/adr/0001-initial-stack.md`.
- Moderation of live media is expensive and privacy-sensitive. Start with
  report-and-block, explicit consent, and human review; do not promise automatic
  detection before it exists.
