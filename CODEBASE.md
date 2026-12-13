# CODEBASE.md

This document maps the repository as it exists and the boundaries the next
slices must preserve. `TARGET.md` records the product brief; this file records
the implementation.

## Current state

The repository is an initial scaffold:

- `apps/server` is a Hono 5 app factory with request-id, structured errors,
  session bootstrap, and the M1-M9 slices: age gate, profile/Date mode,
  queue/matching, decisions/friendship/block/reports, chat, group rooms,
  WebSocket presence and signaling, direct calls and the SFU boundary, and
  perimeter hardening with rate limits and readiness.
- `apps/client` is the .NET 10 WinForms client: auth flows, the main shell,
  rooms, chats, and friends views, with shared components, theme, validation
  helpers, and 119 xUnit tests under `apps/client/Tests`; `dotnet format` and a
  warnings-as-errors build gate it.
- Root tooling provides oxlint, oxfmt, the vendored anti-slop plugin, Lefthook,
  file and emoji checks, lint workflows, and server/emulator CI tests.
- Agent documentation, Graphify wiring, and the shared skill set are installed.

F1 provides emulators/rules. F2 Auth, F3 Firestore user/profile, F4 Realtime
Database queue/presence, and F5-F8 Firestore and LiveKit adapters sit behind
ports; see `docs/FIREBASE-CHAT.md` and `docs/FIREBASE-SESSIONS.md`. Staging
access is verified; automatic composition and smoke runs remain pending.

M3 queue/matching, M4 social rules, M5 chat, M6 room lifecycle, and M8 direct
calls/SFU boundary are implemented in memory behind their ports. F8 adds
Firestore room/call adapters and the LiveKit Cloud signer; the default runtime
still selects in-memory storage and the dev SFU issuer. The client screens are
demo UI over local validation; planned paths below remain contracts, not code.

## Runtime shape

```text
Windows client (.NET 10 WinForms)
  -> HTTPS JSON: auth, profile, queue, date mode, connect, friends, rooms, history
  -> WebSocket: queue, presence, signaling, chat events
  -> WebRTC: 1:1 peer-to-peer or group SFU, with TURN fallback
  -> WebView2: camera and microphone media surface

Hono server (Node.js 24)
  -> routes: validate, authorize, call a service
  -> services: orchestrate domain rules, repositories, and realtime
  -> domain: pure state transitions and invariants
  -> repositories: Firebase Firestore durable state, Realtime Database queue and presence
  -> realtime: WebSocket sessions, room membership, and signaling relay
```

The server owns the state machine. The client may render optimistic UI for
typing and message delivery, but a match, friendship, or block is only real
after the server confirms it.

## Repository tree

```text
apps/
  client/
    Program.cs
    client.csproj
    client.slnx
    Assets/
      Favicons/
        hermes.ico
        hermes-multi.ico
        hermes.png
        hermes.svg
      Font/
        BeVietnamPro-Bold.ttf
        BeVietnamPro-Italic.ttf
        BeVietnamPro-Regular.ttf
      Icons/*.svg
    Auth/
      Login/
        LoginForm.cs
        LoginForm.Designer.cs
        LoginForm.resx
      Register/
        RegisterForm.cs
        RegisterForm.Designer.cs
      PasswordRecovery/
        ForgotPasswordForm.cs
        ForgotPasswordForm.Designer.cs
    Components/
      Auth/
        AuthPreviewPane.cs
        AuthPreviewPane.Designer.cs
      Buttons/
        AppButton.cs
        ButtonSurface.cs
      Dialogs/
        AppDialog.cs
        DialogBackdrop.cs
      Feedback/
        EmptyStateView.cs
        EmptyStateView.Designer.cs
      Inputs/
        AppComboBox.cs
        AppTextBox.cs
        RoundedSelect.cs
      Layouts/
        CardSurface.cs
        ControlLayout.cs
        HermesForm.cs
        WindowPlacement.cs
      Navigation/
        MainNavBar.cs
        MainNavBar.Designer.cs
        MainTab.cs
    Core/
      BrandAssets.cs
      SvgIconHelper.cs
      Theme/
        AppFonts.cs
        AppPalette.cs
        AppTypeface.cs
      Validation/
        AgeGate.cs
        InputValidation.cs
    Main/
      MainForm.cs
      MainForm.Designer.cs
      Views/
        Rooms/
          RoomJoinSummary.cs
          RoomsView.cs
          RoomsView.Designer.cs
        Chats/
          ChatDialogs.cs
          ChatSampleData.cs
          ChatsView.Actions.cs
          ChatsView.cs
          ChatsView.Composer.cs
          ChatsView.Designer.cs
          ChatsView.Feed.cs
          ChatsView.Scroll.cs
          ChatsView.Search.cs
          ChatsView.Sidebar.cs
        Friends/
          FriendDialogs.cs
          FriendSampleData.cs
          FriendsView.cs
          FriendsView.Designer.cs
          FriendsView.Lists.cs
          FriendsView.Navigation.cs
          FriendsView.Requests.cs
    Tests/
      client.Tests.csproj
      Helpers/
        ControlTestHelper.cs
        StaTestRunner.cs
        WinFormsCollection.cs
      *Tests.cs
  server/
    src/
      app.ts, dev.ts, index.ts
      context/       app-context.ts
      domain/        auth.ts, call.ts, conversation.ts, decision.ts, matching.ts, profile.ts, realtime.ts, room.ts, social.ts, user.ts
      lib/           app-error.ts, clock.ts, env.ts, firebase-env.ts, idempotency.ts, livekit-env.ts, logger.ts, rate-limiter.ts
      middleware/    auth.ts, error.ts, rate-limit.ts, request-hardening.ts, request-id.ts, request-logger.ts, validate.ts
      realtime/      hub.ts, livekit.ts, node-websocket.ts, sfu.ts, signaling.ts
      repositories/  block-, call-, conversation-, decision-, friendship-, message-, profile-, queue-, report-, room-, spark-, user-repository.ts, firebase/*
      routes/        auth.ts, calls.ts, chat.ts, friends.ts, profile.ts, realtime.ts, reports.ts, rooms.ts, spark.ts, protected.ts, v1.ts
      schemas/       *.schema.ts (auth, call, chat, env, firebase-auth, firebase-env, firestore, firestore-call, firestore-chat, firestore-room, firestore-social, firestore-spark, idempotency, livekit-env, livekit-token, profile, realtime, realtime-database, room, social, spark), text.ts
      services/      auth-service.ts, call-service.ts, chat-service.ts, eligibility.ts, profile-service.ts, room-service.ts, social-service.ts, spark-decision.ts, spark-service.ts; types/ call-services.ts, domain.ts, firebase*.ts, http.ts, livekit.ts, realtime.ts, repositories.ts, runtime.ts, services.ts, index.ts
    tests/
      app/, domain/, firebase/, lib/, middleware/, realtime/, repositories/, routes/, schemas/, services/, support/, types/
    package.json, tsconfig.json, tsconfig.test.json
    vitest.config.ts, vitest.emulator.config.ts
    pnpm-lock.yaml, pnpm-workspace.yaml
    .env.example, .env.emulator.example
.firebaserc, firebase.json, firestore.rules
firestore.indexes.json, database.rules.json
docs/
  adr/
    0001-initial-stack.md
    0002-media-surface.md
    0003-firebase-data-platform.md
    0004-group-call-topology.md
    0005-date-mode-matching.md
  *.md, reviews/*.md, verification/*.md
scripts/
  check-emoji.mjs
  check-lines.mjs
tools/
  oxlint/anti-slop/
.agents/, .codex/, .opencode/   agent definitions, skills, hooks, plugins
```

## Server layers

### `src/routes/`

Thin Hono route modules. Each route validates input, resolves the authenticated
user, calls a service, and maps the result to a response. Route modules do not
contain business rules.

Implemented protected route groups: `auth`, `profile`, `spark`, `friends`,
`reports`, `chat`, `rooms`, `calls`, and `realtime`:

| Group      | Responsibility                                             |
| ---------- | ---------------------------------------------------------- |
| `auth`     | session bootstrap, 18+ verify-age, refresh, revoke         |
| `profile`  | profile read and update, avatar upload intent, age gate    |
| `spark`    | join queue, leave queue, current session, date mode, connect decision |
| `rooms`    | create a room, join, leave, end, participant list, SFU token |
| `calls`    | direct call invite, accept, decline, end, active lookup    |
| `friends`  | list, remove, block, unblock, batched friend presence      |
| `chat`     | conversation list, message page, send, read receipt        |
| `reports`  | create report, list own reports                            |
| `realtime` | authenticated WebSocket handshake, presence, signaling relay |

`health` lives on the root app.

### `src/middleware/`

The perimeter: request ids and auth run once; `request-logger.ts` records id,
method, path, status, duration, and user id only; `request-hardening.ts` adds
security headers plus the body-size and JSON gates; `rate-limit.ts` applies the
policies in `routes/v1.ts`. The limiter (`lib/rate-limiter.ts`) is in-memory
behind the `RateLimiter` port; F10 adds a shared store.

### `src/domain/`

Pure TypeScript. No Hono context, no Firebase Admin SDK, no WebSocket, no
`Date.now`, and no `Math.random`.

Implemented: `auth.ts`, `user.ts`, `profile.ts`, `matching.ts`, `decision.ts`,
`conversation.ts`, `social.ts`, `room.ts`, `call.ts`, and `realtime.ts` (Date mode, queue,
Spark, room, and presence transitions, decisions, message ordering, receipts,
block, report categories, 3-to-5 room capacity and ownership, and signal
authorization). The injected `Clock` lives in `src/lib/clock.ts`.

Planned modules:

| Module            | Responsibility                                   |
| ----------------- | ------------------------------------------------ |
| `spark-state.ts`  | queue, matched, active, ended transitions        |
| `friendship.ts`   | creation, removal, block invariants              |
| `date-matching.ts`| opt-in profile compatibility for 1:1 date mode   |

### `src/services/`

Use cases that combine domain rules with repositories and realtime effects.
Implemented: `auth-service.ts`, `profile-service.ts`, `spark-service.ts`,
`spark-decision.ts`, `social-service.ts`, `chat-service.ts`,
`room-service.ts`, and `call-service.ts` (session, profile, matching, social,
chat, room lifecycle, direct calls, and SFU token issuance).

Services are the only layer that writes to repositories or publishes realtime
events. They must be idempotent where a retry is possible.

### `src/repositories/`

Ports and adapters for users, profiles, queue, sparks, decisions, friendships,
blocks, conversations, messages, reports, and rooms; every port has an
in-memory adapter and a contract suite under `apps/server/tests/repositories`.
F2-F7 add the Firebase adapters; F8 owns Firestore rooms, participants, the
transactional 3-to-5 capacity check, and block eviction.

Firebase adapters keep collection paths, Realtime Database paths, rules
assumptions, and emulator setup here, not in routes or domain, and always take
an explicit client or transaction. The Admin SDK is server-only.

### `src/realtime/`

Implemented in `src/realtime/hub.ts`, `src/realtime/signaling.ts`,
`src/realtime/node-websocket.ts`, `src/realtime/sfu.ts`, and
`src/routes/realtime.ts` (`/api/v1/realtime/ws`). The transport is the
`@hono/node-server` built-in `upgradeWebSocket` with a `ws` server passed to
`serve({ websocket })`; `@hono/node-ws` is deprecated and absent. The hub
manages authenticated connections, presence leases, heartbeat renewal, idle
sweeps, a per-user socket cap, authorized WebRTC, call, and group relay, and
`DomainEvent` fan-out. `sfu.ts` owns the `SfuTokenIssuer` boundary. Frames use
protocol version `1` and are validated with Valibot
(`src/schemas/realtime.schema.ts`); SDP, ICE candidates, and tokens never reach
logs. `src/index.ts` stays fetch-only; upgrades require `src/dev.ts`, which
starts the presence and call sweep timers and passes the `ws` server to `serve`.

### `src/context/`, `src/schemas/`, and `src/lib/`

`context/` owns typed Hono env, context, middleware/router aliases, factory, and
accessors. `schemas/` owns Valibot schemas and shared text validation; `lib/` owns config, logs, and errors; `types/` owns the public server contracts except Valibot-inferred document types, which stay with their schemas.

## Client layers

### `Components/`

React-style reusable UI. `Buttons/` and `Inputs/` own the rounded controls,
`Dialogs/` owns the themed modal and its blurred, dimmed backdrop (`MessageBox`
is not used), `Feedback/` owns the
empty state, `Auth/` owns the shared brand pane, `Layouts/` owns the form base,
card, and layout helpers, and `Navigation/` owns the icon navbar and `MainTab`.
Screens compose these components; components never depend on a screen.

### `Core/`

Shared data-free helpers: palette and font ownership (`Theme/`), SVG rendering
(`SvgIconHelper`, the embedded Be Vietnam Pro typeface through `AppTypeface`,
and the transparent brand mark through `BrandAssets`), and pure validation.
Forms and components may depend on Core; Core never depends on a form or
component.

### `Auth/`

Authentication flows grouped by feature. `Login/`, `Register/`, and
`PasswordRecovery/` each own their form, designer file, and resources. The shared
brand column lives in `Components/Auth/AuthPreviewPane`.

### `Main/`

The signed-in shell. `MainForm` owns tab visibility, theme changes, and the
profile and notification menus. `Views/Rooms` keeps its pure
`RoomJoinSummary`; `Views/Chats` and `Views/Friends` split their entry point,
feed or list, actions, search, sample data, and dialogs across partial files.
Chats support reply, reaction, recall, forward, pin, voice notes, and a
searchable settings sidebar. Friends support search, sort, filter, grouping,
request acceptance and recall, and themed profile dialogs.

### `Tests/`

The xUnit project lives inside the app folder so client code and client tests
ship together. The main project excludes `Tests/**`. Tests run through the
`StaTestRunner`, use `ControlTestHelper.Find` for named controls, and need the
`WinForms` collection because MaterialSkin theme state is process-wide.

### Planned layers

| Layer             | Responsibility                                                 |
| ----------------- | -------------------------------------------------------------- |
| `Application/`    | use cases, command handlers, validation of local input         |
| `Domain/`         | client models and display rules, no network or WinForms types  |
| `Infrastructure/` | typed HTTP clients, WebSocket client, WebView2 bridge, storage |

The media surface is a WebView2 control. The native client owns navigation,
chat, friendship, and settings; the embedded page owns camera and microphone
capture for peer-to-peer Sparks and SFU Rooms through a narrow contract. See
`docs/adr/0002-media-surface.md` and `docs/adr/0004-group-call-topology.md`.

## Data model

Firestore owns durable records, Realtime Database owns queue and presence,
Firebase Auth owns identity, and Cloud Storage owns avatars. See
`docs/adr/0003-firebase-data-platform.md`.

Planned Firestore collections:

| Collection        | Key fields                                                            |
| ----------------- | --------------------------------------------------------------------- |
| `users`           | id, phone or email hash, age_verified_at, status, created_at          |
| `profiles`        | user_id, display_name, bio, avatar_key, languages, interests, date_mode_enabled, matchable_fields, date_preferences |
| `sessions`        | id, user_id, refresh_hash, device, expires_at, revoked_at             |
| `spark_sessions`  | id, user_a, user_b, state, started_at, ended_at                       |
| `spark_decisions` | spark_id, user_id, decision, decided_at                               |
| `rooms`           | id, owner_id, state, max_participants, created_at, ended_at           |
| `room_participants` | room_id, user_id, joined_at, left_at, role                          |
| `calls`           | id, caller_id, callee_id, state, created_at, ring_expires_at, accepted_at, ended_at, ended_by, end_reason |
| `friendships`     | id, user_low, user_high, created_at, removed_at                       |
| `blocks`          | blocker_id, blocked_id, created_at                                    |
| `conversations`   | id, friendship_id, last_message_at                                    |
| `messages`        | id, conversation_id, sender_id, body, sent_at, delivered_at, read_at  |
| `reports`         | id, reporter_id, reported_id, spark_id, category, description, status |

Use canonical friendship ids and transactional creation, keep messages in a
subcollection with a stable ordering field, and add composite indexes for real
queries; never scan a collection in application code.

Realtime Database paths are limited to queue entries, presence leases, and
short-lived signaling metadata. Durable history never lives there.

Date mode keeps its opt-in flag, matchable field list, and explicit preferences
on the profile. The matcher reads only those fields. It never infers a trait or
writes a private score to a public document.

Rooms and room participants are durable records. The server enforces the
five-person cap and removes a blocked participant in the same transaction or
realtime action that records the block.

## State machines

### Spark

```text
queued -> matched -> active -> ended
any state -> cancelled
```

Rules:

- `matched` requires two eligible users.
- `active` starts when both clients are in the session; media and side chat are
  live immediately.
- Either user can mute, turn off camera, or leave during `active`.
- `ended` is terminal and records who ended and why.
- A reconnect may resume `active` inside the grace window; it may not resume
  `ended`.

### Connect decision

```text
pending -> accepted
        -> declined
        -> expired
```

A decision is private. The service may publish a friendship event only when
both decisions are `accepted` and the friendship insert succeeds.

### Room

```text
created -> active -> ended
participant: invited -> joined -> left
```

Rules:

- `active` requires at least three participants.
- The server rejects a sixth participant with `ROOM_FULL`.
- A block removes the blocked participant immediately and records the action.
- `ended` is terminal and closes the media session and side chat.
- Owner leave transfers ownership to the earliest-joined active member, or ends the room if empty.
- A reconnect may rejoin an `active` room inside the grace window.

### Date mode match

```text
idle -> searching -> matched -> active -> ended
                 -> cancelled
```

A date match is still a one-to-one Spark. The server filters the queue by the
user's explicit preferences, scores only the fields the user marked as
matchable, and never sends a rejection reason to the other person.

### Direct call

```text
ringing -> accepted -> ended
        -> declined
        -> missed
ringing -> ended (caller cancels)
active  -> ended (block or unfriend)
```

Rules:

- One ringing or accepted call per user; another invite is `CALLER_BUSY` or
  `CALLEE_BUSY`.
- `acceptCall` rechecks block and friendship; an expired invite is `CALL_MISSED`.
- A scheduled sweep moves an expired ring to `missed` and publishes
  `call.missed`.
- A block, unfriend, or either participant ends it with a recorded reason.
- A media signal is authorized only while the call is `accepted`.

## API conventions

- JSON over HTTPS with `Authorization: Bearer <token>`, an echoed request id,
  and a 64 KiB default body limit (`MAX_BODY_BYTES`).
- Idempotency key required for decision, message send, block, and call invite.
- Mutating routes require `Content-Type: application/json` (`415`) and return
  `413` over the body limit; rate-limited routes return `429` with
  `Retry-After` and `X-RateLimit-*`.
- Errors use a stable shape: `{ "error": { "code", "message", "requestId" } }`
  with a Vietnamese message and an English code.
- User-facing messages are Vietnamese. Codes and logs are English.
- Pagination uses an opaque cursor, not page numbers.
- WebSocket frames carry `v: 1`, a discriminated `type`, and Valibot-validated
  fields; server errors reuse the same code vocabulary as HTTP.

## Testing

Server tests use Vitest at `apps/server/tests`, grouped by layer. Route tests use
`app.request()`; domain tests are pure and table-driven. The Firebase emulator
suite lives in `tests/firebase`. Add a test for every state transition and
refusal path; WebSocket tests start a real `ws` server and assert frames.

Client tests use xUnit at `apps/client/Tests`. Pure helpers such as
`InputValidation`, `AgeGate`, and `RoomJoinSummary` are table-tested. Form tests
run on an STA thread through `StaTestRunner` and assert named controls,
Vietnamese copy, navigation, DPI layout, validation, the age gate, date-mode,
and the chat view's layout, search, sending, and sidebar. Keep view models free
of WinForms types.

## Known risks

- Group rooms need an SFU; mesh does not hold a five-person call on home upload.
- Date mode can encode bias if it infers traits; keep it to explicit fields.
- Firestore document design is the main data risk: avoid unbounded arrays, hot
  documents, and collection scans; keep messages in a subcollection.
- Security rules are production code; deny direct client writes by default and
  cover them with emulator tests before launch.
- WebRTC in a WinForms host is the highest technical risk; WebView2 mitigates it.
- Serverless platforms may not support long-lived WebSocket signaling; see
  `docs/adr/0001-initial-stack.md`.
- Live media moderation is expensive and privacy-sensitive; start with
  report-and-block and human review, not promised detection.
