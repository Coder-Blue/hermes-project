# CODEBASE.md

This document maps the repository as it exists and the boundaries the next
slices must preserve. `TARGET.md` records the product brief; this file records
the implementation.

## Current state

- `apps/server` is a Hono 5 app factory with request-id, structured errors,
  session bootstrap, and the M1-M9 slices: age gate, profile/Date mode,
  queue/matching, decisions/friendship/block/reports, chat, group rooms,
  WebSocket presence and signaling, direct calls and the SFU boundary, and
  perimeter hardening with rate limits and readiness. `PERSISTENCE=firestore`
  composes Firebase Auth, Firestore, and the Realtime Database queue.
- `apps/client` is the .NET 10 WinForms client: auth flows, the main shell,
  rooms, chats, and friends views, shared components, theme, validation, an
  Application layer (contracts, ports, session), and an Infrastructure layer
  (typed HTTP client, auth gateways, realtime WebSocket, composition root). It
  persists the Windows session with DPAPI, restores it at startup, scales
  programmatic dialogs per monitor, and has 207 xUnit tests under
  `apps/client/Tests`; `dotnet format` and a warnings-as-errors build gate it.
- Root tooling provides oxlint, oxfmt, the vendored anti-slop plugin, Lefthook,
  file and emoji checks, lint workflows, server/emulator CI tests, the Windows
  release pipeline, and the multi-arch server image pipeline.
- Agent documentation, Graphify wiring, and the shared skill set are installed.

F1 provides emulators. F2 Auth, F3 Firestore user/profile, F4 Realtime Database
queue/presence, F5-F8 Firestore and LiveKit adapters, and F9 security rules are
implemented; see `docs/FIREBASE-CHAT.md`, `docs/FIREBASE-SESSIONS.md`, and
`docs/FIREBASE-RULES.md`. `PERSISTENCE=firestore` completes the composition.
`GET /metrics` and `pnpm --dir apps/server smoke` cover the local F10
observability work; the live staging token run is blocked on hosting.

M3 queue/matching, M4 social rules, M5 chat, M6 room lifecycle, and M8 direct
calls/SFU boundary are implemented in memory behind their ports. F8 adds
Firestore room/call adapters and the LiveKit Cloud signer; the default runtime
still selects in-memory storage and the dev SFU issuer. The Windows client now
talks to the server for the product flows listed in `docs/INTEGRATION.md`,
including the WebView2 camera and microphone surface, WebRTC signaling with
TURN fallback, and LiveKit group Rooms. The Vercel entrypoint is
`api/server.ts` with `src/node-server.ts`, Redis fan-out, Vercel Cron sweeps,
and Cloudflare TURN; see `docs/DEPLOY-VERCEL.md`.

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
    Application/
      Contracts/   auth, social, chat, spark, room, call, and realtime DTOs
      Ports/       IHermesApi, IAuthGateway, IRealtimeClient, ISessionTokenStore
      Session/     HermesSession, ISessionService, HermesSessionService
    Infrastructure/
      Auth/        Firebase and dev gateways, SessionTokenStore, DPAPI session storage
      Composition/ HermesClientComposition
      Configuration/ HermesClientOptions
      Http/        HermesApiClient partials, JSON context, error mapping
      Realtime/    HermesRealtimeClient, frame parsing, heartbeat
    installer/
      hermes.iss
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
      AgeVerification/
        AgeVerificationForm.cs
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
          SparkSessionDialog.cs
          SparkSessionDialog.Actions.cs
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
          ChatsView.Server.cs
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
        FakeHermesApi.cs
        StaTestRunner.cs
        StubHttpMessageHandler.cs
        TestSessionService.cs
        WinFormsCollection.cs
      *Tests.cs
  server/
    Dockerfile
    .dockerignore
    src/
      app.ts, dev.ts, index.ts
      context/       app-context.ts
      domain/        auth.ts, call.ts, conversation.ts, decision.ts, matching.ts, profile.ts, realtime.ts, room.ts, social.ts, user.ts
      lib/           app-error.ts, clock.ts, env.ts, firebase-env.ts, idempotency.ts, livekit-env.ts, logger.ts, metrics.ts, rate-limiter.ts
      middleware/    auth.ts, error.ts, rate-limit.ts, request-hardening.ts, request-id.ts, request-logger.ts, validate.ts
      realtime/      hub.ts, livekit.ts, node-websocket.ts, sfu.ts, signaling.ts
      repositories/  block-, call-, conversation-, decision-, friendship-, message-, profile-, queue-, report-, room-, spark-, user-repository.ts, firebase/* (composition.ts selects the Firebase set)
      routes/        auth.ts, calls.ts, chat.ts, friends.ts, profile.ts, realtime.ts, reports.ts, rooms.ts, spark.ts, protected.ts, v1.ts
      schemas/       *.schema.ts (auth, call, chat, env, firebase-auth, firebase-env, firestore, firestore-call, firestore-chat, firestore-room, firestore-social, firestore-spark, idempotency, livekit-env, livekit-token, profile, realtime, realtime-database, room, social, spark), text.ts
      services/      auth-service.ts, call-service.ts, chat-service.ts, eligibility.ts, profile-service.ts, room-service.ts, social-service.ts, spark-decision.ts, spark-service.ts; types/ call-services.ts, domain.ts, firebase*.ts, http.ts, livekit.ts, realtime.ts, repositories.ts, runtime.ts, services.ts, index.ts
    scripts/          smoke.ts
    tests/
      app/, domain/, firebase/, lib/, middleware/, realtime/, repositories/, routes/, schemas/, services/, support/, types/
    package.json, tsconfig.json, tsconfig.test.json
    vitest.config.ts, vitest.emulator.config.ts
    pnpm-lock.yaml, pnpm-workspace.yaml
    .env.example, .env.emulator.example
.firebaserc, firebase.json, firestore.rules
firestore.indexes.json, database.rules.json
compose.yaml                  server and Caddy Docker Compose stack
deploy/
  Caddyfile, hermes-server.service
.github/workflows/
  ts-lint.yml, csharp-lint.yml, vitest.yml, firebase-emulator-tests.yml,
  client-build.yml, server-image.yml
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
blocks, conversations, messages, reports, rooms, and calls; every port has an
in-memory adapter and a contract suite under `apps/server/tests/repositories`.
`firebase/composition.ts` builds the Firebase verifier, Firestore adapters, and
Realtime Database queue when `PERSISTENCE=firestore`. `ProfileRepository.applyPatch`
runs in a Firestore transaction, and `BlockRepository.blockedPeerIds` resolves
both directions in one batch. F8 owns Firestore rooms, participants, the
transactional 3-to-5 capacity check, and block eviction.

Firebase adapters keep collection paths, Realtime Database paths, rules
assumptions, and emulator setup here, not in routes or domain, and always take
an explicit client or transaction. The Admin SDK is server-only.

### `src/realtime/`

Implemented in `src/realtime/hub.ts`, `src/realtime/signaling.ts`,
`src/realtime/node-websocket.ts`, `src/realtime/redis-relay.ts`,
`src/realtime/sfu.ts`, and `src/routes/realtime.ts` (`/api/v1/realtime/ws`). The
transport is the `@hono/node-server` built-in `upgradeWebSocket` with a `ws`
server passed to `serve({ websocket })`; `@hono/node-ws` is deprecated and
absent. The hub manages authenticated connections, presence leases, heartbeat
renewal, idle sweeps, a per-user socket cap, authorized WebRTC, call, and group
relay, and `DomainEvent` fan-out. With `REDIS_URL`, `redis-relay.ts` publishes
every user frame so sockets on different Vercel instances receive it; without
Redis, delivery stays in-process. `sfu.ts` owns the `SfuTokenIssuer` boundary.
Frames use protocol version `1` and are validated with Valibot
(`src/schemas/realtime.schema.ts`); SDP, ICE candidates, and tokens never reach
logs. `src/index.ts` stays fetch-only; `src/dev.ts` starts local timers, while
`api/server.ts` exports the non-listening Vercel server created by
`src/node-server.ts` and leaves sweeps to `/internal/sweep` with
`CRON_SECRET`.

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
`PasswordRecovery/` each own their form, designer file, and resources;
`AgeVerification/` collects the display name and date of birth when the server
reports `needsAgeVerification`. The shared brand column lives in
`Components/Auth/AuthPreviewPane`. Forms call `ISessionService`; they do not
create HTTP clients.

### `Main/`

The signed-in shell. `MainForm` owns tab visibility, theme changes, and the
profile and notification menus. `Views/Rooms` keeps its pure
`RoomJoinSummary`; `Views/Chats` and `Views/Friends` split their entry point,
feed or list, actions, search, sample data, and dialogs across partial files.
Chats support reply, reaction, recall, forward, pin, voice notes, and a
searchable settings sidebar. `ChatsView.Server.cs` maps server conversations
and messages, sends messages, marks receipts, blocks, reports, and invites a
direct call. Friends support search, sort, filter, grouping, themed profile
dialogs, server-loaded presence, unfriend, and block. `RoomsView` raises a
join request; `SparkSessionDialog` polls the server, shows a match, and submits
a private Connect, Skip, or End decision. The in-call media page carries a
private side chat, and the Spark dialog ends the call before sending Connect so
the server accepts the decision. Chat typing frames are relayed to the active
conversation partner.

### `Tests/`

The xUnit project lives inside the app folder so client code and client tests
ship together. The main project excludes `Tests/**`. Tests run through the
`StaTestRunner`, use `ControlTestHelper.Find` for named controls, and need the
`WinForms` collection because MaterialSkin theme state is process-wide.

### `Application/` and `Infrastructure/`

| Layer              | Responsibility                                                        |
| ------------------ | --------------------------------------------------------------------- |
| `Application/`     | contracts, ports, session state, and use-case orchestration           |
| `Domain/`          | planned client models and display rules, no network or WinForms types |
| `Infrastructure/`  | typed HTTP client, auth gateways, token refresh, composition root     |

`IHermesApi` is the narrow port the views use; `HermesApiClient` is the
source-generated JSON implementation. `HermesSessionService` owns the current
session and never exposes a token to a form. `HermesClientComposition` is the
only place that builds `HttpClient` instances, through `IHttpClientFactory`.
`HermesRealtimeClient` keeps the authenticated WebSocket, sends a 20-second
ping, surfaces `domain.event` frames, relays `chat.typing` and `call.chat`, and
sends and receives `webrtc.offer`, `webrtc.answer`, and `webrtc.ice` frames.
`Main/Media` owns the WebView2 surface,
the narrow JSON bridge, and the media form for Sparks, direct calls, and Rooms.
The media page reports peer RTP and LiveKit quality; the native side evaluates
it and turns the camera off after sustained poor quality while keeping audio.

The media surface is a WebView2 control. The native client owns navigation,
chat, friendship, and settings; the embedded page owns camera and microphone
capture for peer-to-peer Sparks, direct calls, and SFU Rooms through a narrow
contract. See `docs/adr/0002-media-surface.md` and
`docs/adr/0004-group-call-topology.md`.

## Data model and state machines

See [docs/DATA-AND-STATE.md](docs/DATA-AND-STATE.md) for the Firestore
collections, the Realtime Database paths, and the Spark, connect-decision,
room, Date mode, and direct-call state machines. Firestore owns durable state;
the Realtime Database owns queue entries, presence leases, and short-lived
signaling metadata.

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

The current suite is 537 server unit/request tests, 88 Firebase emulator tests,
and 207 client tests (including API client, auth, token refresh, session,
DPAPI storage, DPI scaling, realtime frames, and server-backed view tests).
Client tests use xUnit at `apps/client/Tests`. Pure
helpers such as `InputValidation`, `AgeGate`, and `RoomJoinSummary` are
table-tested. Form tests run on an STA thread through `StaTestRunner` and assert
named controls, Vietnamese copy, navigation, DPI layout, validation, the age
gate, date mode, and the chat view's layout, search, sending, and sidebar. Keep
view models free of WinForms types.

## Known risks

- Group rooms need an SFU; mesh does not hold a five-person call on home upload.
- Date mode can encode bias if it infers traits; keep it to explicit fields.
- Firestore document design is the main data risk: avoid unbounded arrays, hot
  documents, and collection scans; keep messages in a subcollection.
- Security rules are production code; keep the F9 deny-by-default rules covered
  by the emulator suite.
- WebRTC in a WinForms host is the highest technical risk; WebView2 mitigates it.
- Serverless platforms may not support long-lived WebSocket signaling; see
  `docs/adr/0001-initial-stack.md`.
- Live media moderation is expensive and privacy-sensitive; start with
  report-and-block and human review, not promised detection.
