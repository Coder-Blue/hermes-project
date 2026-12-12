# CODEBASE.md

This document maps the repository as it exists and the boundaries the next
slices must preserve. `TARGET.md` records the product brief; this file records
the implementation.

## Current state

The repository is an initial scaffold:

- `apps/server` is a Hono 5 app factory with request-id, structured errors,
  session bootstrap, and the M1-M7 slices: age gate, profile/Date mode, queue/matching, decisions/friendship/block/reports, chat, group rooms, and WebSocket presence/signaling relay. Vitest covers every layer.
- `apps/client` is the .NET 10 WinForms client: auth flows, the main shell,
  rooms, chats, and friends views, with shared components, theme, validation
  helpers, and 119 xUnit tests under `apps/client/Tests`; `dotnet format` and a
  warnings-as-errors build gate it.
- Root tooling provides oxlint, oxfmt, the vendored anti-slop plugin, Lefthook,
  file and emoji checks, lint workflows, and server/emulator CI tests.
- Agent documentation, Graphify wiring, and the shared skill set are installed.

F1 provides emulators/rules. F2 Auth, F3 Firestore user/profile, F4 Realtime
Database queue/presence, and F5-F7 Firestore adapters sit behind ports; see
`docs/FIREBASE-CHAT.md`. Staging access is verified; automatic composition and
smoke runs remain pending.

F2-F7 Firebase adapters, M3 queue/matching, M4 social rules, M5 chat, and M6
room lifecycle (in-memory) stay behind ports until composition switches. F8
owns Firestore room persistence. Direct calls and SFU token issuance (M8) remain pending. The client screens are demo UI over local validation; planned
paths below remain contracts, not existing code.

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
      domain/        auth.ts, conversation.ts, decision.ts, matching.ts, profile.ts, room.ts, social.ts, user.ts
      lib/           app-error.ts, clock.ts, env.ts, firebase-env.ts, idempotency.ts, logger.ts
      middleware/    auth.ts, error.ts, request-id.ts, validate.ts
      repositories/  block-, conversation-, decision-, friendship-, message-, profile-, queue-, report-, room-, spark-, user-repository.ts, firebase/*
      routes/        auth.ts, chat.ts, friends.ts, profile.ts, reports.ts, rooms.ts, spark.ts, protected.ts, v1.ts
      schemas/       *.schema.ts (auth, chat, env, firebase-auth, firebase-env, firestore, firestore-chat, firestore-social, firestore-spark, idempotency, profile, realtime-database, room, social, spark), text.ts
      services/      auth-service.ts, chat-service.ts, eligibility.ts, profile-service.ts, room-service.ts, social-service.ts, spark-decision.ts, spark-service.ts; types/ domain.ts, firebase.ts, http.ts, repositories.ts, runtime.ts, services.ts, index.ts
    tests/
      app/, domain/        app.test.ts, conversation.test.ts, decision.test.ts, matching.test.ts, profile.test.ts, room.test.ts, user.test.ts
      firebase/, lib/      auth-*.test.ts, env.test.ts, firebase*.emulator.test.ts, firebase-env.test.ts, firestore-*.test.ts, idempotency.test.ts, realtime-*.test.ts
      middleware/, schemas/, support/, types/ auth.test.ts, error.test.ts, validate.test.ts, text.test.ts, barrel.test.ts, helpers.ts, token-verifier.contract.ts
      repositories/        decision-, message-, profile-, queue-, room-, social-, spark-, user-repository.*
      routes/, services/   auth, chat, decisions, profile, rooms, social, and spark routes; auth-, chat-, eligibility-, room-, social-, and spark-service tests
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
  DEVELOPMENT.md, FIREBASE.md, FIREBASE-PERSISTENCE.md, FIREBASE-QUEUE.md, FIREBASE-REVIEW.md, FIREBASE-SOCIAL.md, FIREBASE-SPARK.md, GITHUB.md, VERIFICATION.md, reviews/firebase-adapters-current.md
  verification/ firebase-auth-current.md, firebase-persistence-f3.md, firebase-queue-f4.md, firebase-shared-branch.md, firebase-social-f6.md, firebase-spark-f5.md, pr-28-*.md, pr-31-profile.md, pr-36-m3.md, pr-39-m4.md, pr-43-m5.md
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

Implemented protected route groups: `auth`, `profile`, `spark`, `friends`, `reports`, `chat`, `rooms`, `realtime`:

| Group     | Responsibility                                             |
| --------- | ---------------------------------------------------------- |
| `auth`    | session bootstrap, 18+ verify-age, refresh, revoke         |
| `profile` | profile read and update, avatar upload intent, age gate    |
| `spark`   | join queue, leave queue, current session, date mode, connect decision |
| `rooms`   | create a room, join, leave, end, participant list          |
| `friends` | list, remove, block, unblock, presence                     |
| `chat`    | conversation list, message page, send, read receipt        |
| `reports` | create report, list own reports                            |
| `calls`   | direct call invite, accept, decline, end                   |
| `health`  | readiness and version                                      |

### `src/domain/`

Pure TypeScript. No Hono context, no Firebase Admin SDK, no WebSocket, no
`Date.now`, and no `Math.random`.

Implemented: `auth.ts`, `user.ts`, `profile.ts`, `matching.ts`, `decision.ts`,
`conversation.ts`, `social.ts`, `room.ts`, and `realtime.ts` (Date mode, queue, Spark, and room
transitions, decisions, message ordering, receipts, block, report categories,
and 3-to-5 room capacity and ownership). The injected `Clock` lives in
`src/lib/clock.ts`.

Planned modules:

| Module            | Responsibility                                   |
| ----------------- | ------------------------------------------------ |
| `spark-state.ts`  | queue, matched, active, ended transitions        |
| `friendship.ts`   | creation, removal, block invariants              |
| `date-matching.ts`| opt-in profile compatibility for 1:1 date mode   |

### `src/services/`

Use cases that combine domain rules with repositories and realtime effects.
Implemented: `auth-service.ts`, `profile-service.ts`, `spark-service.ts`,
`spark-decision.ts`, `social-service.ts`, `chat-service.ts`, and
`room-service.ts` (session, profile, matching, social, chat, and room lifecycle).
Planned: `startDirectCall`.

Services are the only layer that writes to repositories or publishes realtime
events. They must be idempotent where a retry is possible.

### `src/repositories/`

Ports and adapters for users, profiles, queue, sparks, decisions, friendships,
blocks, conversations, messages, reports, and rooms; every port has an
in-memory adapter and a contract suite under `apps/server/tests/repositories`.
F2-F7 add the Firebase adapters; F8 owns Firestore rooms, participants, the
transactional 3-to-5 capacity check, and block eviction.

Firebase adapters keep Firestore collection paths, Realtime Database paths,
security-rule assumptions, and emulator setup here, not in routes or domain.
Every repository method takes an explicit Firebase client or transaction. The
Admin SDK is server-only; the Windows client never receives a service account.

### `src/realtime/`

Implemented in `src/realtime/hub.ts`, `src/realtime/signaling.ts`, and
`src/routes/realtime.ts` (`/api/v1/realtime/ws` via `@hono/node-ws`). Manages
authenticated WebSocket connections, presence leases, heartbeat/ping renewal,
idle connection sweeps, authorized WebRTC 1:1/group signaling relay, and live
`DomainEvent` fan-out. Inbound frames use version `1` and are validated with
Valibot (`src/schemas/realtime.schema.ts`); SDP payloads, ICE candidates, and
auth tokens are never written to logs.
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
(`SvgIconHelper`, the embedded Be Vietnam Pro typeface through `AppTypeface`, and
the transparent vector brand mark through `BrandAssets`), and pure validation
(`Validation/`). Forms and components may depend on Core; Core never depends on a
form or component.

### `Auth/`

Authentication flows grouped by feature. `Login/`, `Register/`, and
`PasswordRecovery/` each own their form, designer file, and resources. The shared
brand column lives in `Components/Auth/AuthPreviewPane`.

### `Main/`

The signed-in shell. `MainForm` owns tab visibility, theme changes, and the
profile and notification menus. The navbar is `Components/Navigation/MainNavBar`.
`Views/Rooms` keeps its pure `RoomJoinSummary`; `Views/Chats` splits the view
entry point, message actions, conversation feed, in-chat search, info sidebar,
sample data, and themed dialogs across partial files; `Views/Friends` splits the
entry point, friend list, requests, navigation, sample data, and dialogs across
partial files, and uses the shared `RoundedSelect` for its sort and filter
pills. Chats support reply, reaction, recall, forward, pin, voice notes,
profile dialogs, and a searchable settings sidebar. Friends support search,
sort, filter, alphabetical grouping, request acceptance and recall, and themed
profile and confirmation dialogs.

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
capture and both media paths: peer-to-peer for one-to-one Sparks and SFU for
group Rooms. The bridge between them is a narrow, documented message contract.
See `docs/adr/0002-media-surface.md` and `docs/adr/0004-group-call-topology.md`.

## Data model

Firebase is the primary data platform. Firestore owns durable records;
Realtime Database owns ephemeral queue and presence state; Firebase Auth owns
phone and email identity; Cloud Storage owns avatars. See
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

Server tests use Vitest at `apps/server/tests`, grouped by layer. Route tests use
`app.request()`; domain tests are pure and table-driven. The Firebase emulator
suite lives in `tests/firebase` and runs in its own workflow. Add a test for
every state transition and every refusal path.

Client tests use xUnit at `apps/client/Tests`. Pure helpers such as
`InputValidation`, `AgeGate`, and `RoomJoinSummary` are table-tested. Form tests
run on an STA thread through `StaTestRunner`, assert named controls, Vietnamese
copy, navigation, DPI layout, password toggles, validation, the 18+ age gate,
the date-mode color change, the icon navbar, and the chat view's three-column
layout, conversation switching, search, sending, and info sidebar. Keep future
view models free of WinForms types.

## Known risks

- Group rooms need an SFU. Mesh works for a local three-person demo but not for
  a reliable five-person call on typical home upload bandwidth.
- Date mode can encode bias if it is allowed to infer traits. Restrict it to
  explicit, user-editable fields and explicit preferences.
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
  report-and-block, clear camera and microphone controls, and human review; do
  not promise automatic detection before it exists.
