# PR 26 review: Hono server baseline

Review date: 2026-12-10
Pull request: https://github.com/Coder-Blue/hermes-project/pull/26
Head commit reviewed: `510b1b9` (`Carliouz` -> `main`)
Reviewer: independent review session, not the author
Decision: do not merge the submitted shape. Keep a minimal Hono base and rebuild
the API in the vertical slices recorded in `PROBLEMS-TASKS.md`.

## Why this revision exists

The pull request adds 7,671 lines across 64 files and seven product areas at
once: auth, profile, Spark matching, Date mode, friendship, chat, rooms, direct
calls, reports, realtime signaling, Firebase rules, and a WinForms control fix.
The repository rule is one complete vertical slice per branch with evidence. A
change of this size cannot be reviewed against `TARGET.md`, and most of its
behavior is not yet connected to a database or a client.

This revision therefore keeps only the parts that are safe to own today:

- a Hono 5 application factory;
- request ids, structured errors, and a single authentication boundary;
- a Valibot request parser for body, path, and query;
- a development-only token verifier so the base can be exercised locally;
- tests for every one of those boundaries.

Feature code, Firebase adapters, realtime signaling, and Firebase configuration
were removed. They return as small slices in `PROBLEMS-TASKS.md`. The WinForms
`RoundedSelect` dispose fix is kept because it is independent and useful.

## Verification of the submitted commit

The commit passed lint, typecheck, and 15 tests across 7 files, a fraction of
roughly 4,000 server lines; the findings below are about behavior and design.

## Findings

Severity: blocker means it cannot merge in this shape; major means it can
produce wrong or unsafe behavior; minor means it is cleanup.

| ID   | Severity | Owner    | Finding                                                                                     |
| ---- | -------- | -------- | ------------------------------------------------------------------------------------------- |
| P-01 | blocker  | Carliouz | Twelve product areas and 64 files in one pull request; no reviewable slice boundary.        |
| P-02 | blocker  | Carliouz | Firebase implementation and configuration belong to iamzyzy, not this pull request.         |
| P-03 | blocker  | iamzyzy  | Firebase rules and indexes have no emulator tests and no provider setup.                    |
| P-04 | major    | Carliouz | Date mode uses `ageYears: 22` for every candidate, so age filters do nothing.               |
| P-05 | major    | Carliouz | Date mode falls back to the normal queue, matching users outside explicit preferences.      |
| P-06 | major    | Carliouz | Connect decisions are accepted before the Spark ends and have no bounded window.            |
| P-07 | major    | Carliouz | Idempotency replay parses cached JSON with `v.parse`; corrupt data becomes a 500.           |
| P-08 | major    | Carliouz | Idempotency keys do not bind to the request body, so a replay can hide a different action.  |
| P-09 | major    | Carliouz | Reports accept any user id and any Spark id without authorizing the attachment.             |
| P-10 | major    | Carliouz | Friendship removal is silent for the other person and leaves the conversation listed.       |
| P-11 | major    | Carliouz | Direct calls are not exclusive; accept does not recheck block or friendship state.          |
| P-12 | major    | Carliouz | SFU tokens are unsigned strings that embed room and user ids; no provider signs them.       |
| P-13 | major    | Carliouz | WebSocket handlers discard promises with `void`, so repository failures are unhandled.      |
| P-14 | major    | Carliouz | Hono 4 was used; params and query bypass Valibot; middleware is repeated per router.        |
| P-15 | major    | Carliouz | No rate limit exists for auth, queue join, decisions, messages, or reports.                 |
| P-16 | major    | Carliouz | Unknown errors are logged as raw objects; SDP, tokens, or bodies can reach logs.            |
| P-17 | major    | Carliouz | Schema duplication: domain types, Firestore schemas, and Valibot schemas drift.             |
| P-18 | major    | Carliouz | Firebase and in-memory adapters share files; call storage lives inside room storage.        |
| P-19 | major    | Carliouz | Tests are excluded from typecheck and cover only a thin set of transitions and refusals.    |
| P-20 | major    | Carliouz | Room cap trusts the stored `maxParticipants`; message cursors use `sentAt` and message ids. |
| P-21 | major    | Carliouz | Age verification can re-run with a different date of birth and stores no immutable record.  |
| P-22 | minor    | Carliouz | Request ids accept any 128-character header and the error shape makes `requestId` optional. |
| P-23 | minor    | Carliouz | Welcome copy still advertises Hono on Vercel instead of Hermes.                             |
| P-24 | minor    | Carliouz | Postman workspace metadata is committed with a workspace id.                                |
| P-25 | minor    | Carliouz | The WinForms dispose fix was untested and unrelated; this revision reverts it.              |
| P-26 | minor    | Carliouz | Hono 4 and `firebase-admin` are stale; the server workspace has its own lockfile.           |
| P-27 | minor    | docs     | `CODEBASE.md` claimed a two-test scaffold while the branch had a full API.                  |
| P-28 | minor    | Carliouz | There is no `secureHeaders`, body-size limit, or content-type policy on the API.            |
| P-29 | minor    | Carliouz | Realtime presence has no lease or idle timeout, so a vanished client stays online.          |
| P-30 | minor    | Carliouz | `listFriends` issues one profile and presence query per friend instead of batching.         |

## Detailed findings

### P-01 Scope and reviewability

`git diff --stat main...510b1b9` reports 64 files, 7,671 insertions, and 21
deletions. The pull request mixes server API, Firebase configuration, realtime,
and a WinForms fix. There is no way for a reviewer to verify every state
transition, every refusal path, and every privacy rule in one pass.

Required split: auth and age gate, profile and Date mode settings, queue and
match, decisions and friendship, chat, rooms, direct calls, reports, realtime.
Each slice gets its own branch, tests, and evidence.

### P-02 Firebase ownership

The branch adds `apps/server/src/repositories/firebase.ts`, seven Firestore or
Realtime Database adapters, `firebase.json`, `firestore.rules`,
`firestore.indexes.json`, `database.rules.json`, and `firebase-admin` to
`package.json`. Firebase is iamzyzy's work. Carliouz owns the Hono boundary and
the repository interfaces; iamzyzy implements the adapters and rules.

The baseline keeps a provider-neutral `TokenVerifier` interface. The Firebase
adapter is F2 in `PROBLEMS-TASKS.md`.

F2 follow-up: iamzyzy implemented the `TokenVerifier` with
`firebase-admin/auth` under `src/repositories/firebase`; app composition remains
the handoff. P-02 ownership is satisfied for F2.

### P-03 Firebase rules without tests

The rules deny all writes and allow authenticated reads of `users` and
`profiles` by document id. They are not exercised by the emulator, and the
Realtime Database rule allows any authenticated user to read every presence
entry:

```json
"presence": {
  "$uid": {
    ".read": "auth != null"
  }
}
```

Presence leaks online state across all users. The queue path is not covered.
Rules are production code and need emulator tests before they are merged.

F1 follow-up: the new local baseline denies all Firestore and Database client
reads and writes, including presence and queue, and has four emulator-backed
rule tests. Feature-specific read grants and full coverage remain F9; P-03 is
not closed by this baseline.

### P-04 Hardcoded age

`apps/server/src/services/spark-service.ts:114` and `:133` set `ageYears: 22`
for every queue candidate. `passesDateHardFilters` compares that constant with
`minAge` and `maxAge`, so the age filter is always true for the default range or
always false for a range that excludes 22. Date mode cannot work.

The fix is to store a private birth date on the user record, calculate the age
at match time with the injected clock, and never return the birth date to a
client. The baseline leaves Date mode out until M3.

M1 follow-up: `UserRecord.birthDate` and the injected clock now exist, so M3 can
calculate age at match time. P-04 remains open until the queue stops using
`ageYears: 22`.

M3 follow-up: `matching.ts` calculates each candidate's age from
`UserRecord.birthDate` at match time using the injected `Clock`, and
`spark-service.ts` batches user and profile lookups. P-04 is closed for M3; F4
and F5 remain the open Firestore/Realtime Database handoff.

### P-05 Date mode fallback

`selectQueueMatch` falls back to the normal queue when no Date mode candidate
passes the filters. A user who sets an age range or language preference can
then be matched with someone outside it. That contradicts `TARGET.md`: Date
mode uses explicit preferences only, and a skip returns to the queue without a
rejection signal. The next implementation must stay queued instead of falling
back.

M3 follow-up: Date mode queries only `listWaiting({ dateMode: true })` and
requires mutual satisfaction of both users' `matchableFields`; an empty
matchable-field list applies no preference filters. Incompatible candidates stay
queued without falling back to casual matching. P-05 is closed for M3.

### P-06 Decision state and window

`submitDecision` checks only that the user is a participant. It does not check
that the Spark is `ended`, and it has no decision deadline. A user can decide
while the call is active, and a decision never expires. `TARGET.md` requires a
private decision with a bounded window after the Spark ends.

The next slice must define the window duration as a product decision, enforce
it with the injected clock, and return a stable `DECISION_WINDOW_CLOSED` error.
It must still return no partner decision and no rejection reason.

M4 follow-up: `decision.ts` and `spark-service.ts` require `state === "ended"`
and enforce `DECISION_WINDOW_SECONDS` (default 900s) with the injected `Clock`,
returning `SPARK_NOT_ENDED` or `DECISION_WINDOW_CLOSED` without exposing the
partner's decision. P-06 is closed for M4; F5 remains the Firestore handoff.

F5 follow-up: `spark_sessions/<id>` persists `decision_deadline_at` when ended,
`spark_active_users/<uid>` serializes live Spark creation in transactions, and
`spark_decisions/<spark>:<user>` enforces one transactional decision per user.

### P-07 and P-08 Idempotency

`spark-service.ts:265`, `social-service.ts:116`, `chat-service.ts:122`, and
`call-service.ts:53` all do `v.parse(Schema, JSON.parse(cached))`. A corrupt or
old cached value throws out of the service and becomes a 500. The store also has
no TTL and no size bound.

The key is scoped to the operation, but it is not bound to the request body. A
client can reuse the same key with a different message body or decision and
receive the first result, which hides the second action. The next baseline must
store a request fingerprint next to the result and return
`IDEMPOTENCY_KEY_REUSED` on a mismatch.

M4 follow-up: `lib/idempotency.ts` enforces TTL, bounded capacity, safe JSON
recovery without 500s, and canonical SHA-256 request payload fingerprints that
reject mismatched reuse with `IDEMPOTENCY_KEY_REUSED`. P-07 and P-08 are closed
for M4.

### P-09 Report authorization

`createReport` checks only that the reporter is not the reported user. It does
not check that the reported user exists, that the reporter belongs to the
attached Spark, or that the reported user is the Spark partner. A client can
attach any `sparkId` and any user id to a report.

Reports are safety evidence. The next slice must validate the target and the
session, keep only metadata the reporter can see, and never upload media by
default.

M4 follow-up: `social-service.ts` rejects self-reports, verifies that the
reported user exists, and confirms that any attached `sparkId` belongs to the
exact reporter/reported pair before saving metadata-only reports. P-09 is
closed for M4.

### P-10 Friendship removal

`removeFriend` deletes the friendship on the server but sends no event to the
other person, and `listConversations` returns every conversation row regardless
of friendship state. Reads still authorize membership and block, but not
friendship, so the other client keeps a friend and a chat that the server no
longer treats as a friendship.

Removal must notify both sides immediately and hide or close the conversation.
The realtime frame contract needs a `friend.removed` event.

M4 follow-up: `social-service.ts` emits a `friend.removed` domain event on both
unfriend and block; conversation list filtering and WebSocket frame delivery
remain open for M5 and M7. P-10 is closed for M4.

M5 follow-up: `chat-service.ts` hides conversations whose friendship is removed
or whose pair is blocked, and refuses every read, send, delivery, and read
receipt after unfriend or block. P-10 is closed for M5; WebSocket delivery of
`friend.removed` remains open for M7.

### P-11 Direct calls

`inviteCall` does not check whether either user already has a ringing or
accepted call. Two calls can be created for the same person. `acceptCall` does
not recheck block or friendship, so a call that was valid when it started can
be accepted after a block. The `missed` state is declared but never used.

The next slice needs one active call per user, a ringing timeout, and a block
check on every transition.

M8 follow-up: `CallRepository` enforces one active call per user, `acceptCall`
rechecks block and friendship, a scheduled sweep marks expired ringing calls
`missed`, and block or unfriend ends a live call. P-11 is closed; F8 owns
Firestore call persistence.

### P-12 SFU token

`room-service.ts:290` returns:

```ts
token: `sfu_${roomId}_${userId}_${crypto.randomUUID()}`;
```

The token is not signed by an SFU provider and carries the room and user ids in
plain text. It cannot be verified, and any client can mint the same shape. This
must be an opaque, short-lived token issued by the real SFU adapter, with the
provider secret outside the repository.

M8 follow-up: `SfuTokenIssuer` in `src/realtime/sfu.ts` returns opaque 32-byte
tokens with a 30-900s TTL, no embedded ids, and `verifiable: false`; an
unconfigured issuer fails closed with `503 SFU_NOT_CONFIGURED`. P-12 is closed.

### P-13 WebSocket promises

`app.ts:259`, `:270`, and `:275` call `void hub.register(...)`,
`void hub.handleInboundMessage(...)`, and `void hub.unregister(...)`. If
presence or a repository call rejects, the rejection is unhandled and the
socket stays open. The handler must catch, log ids and the outcome only, and
close the socket with a policy code when registration fails.

M7 follow-up: callbacks await inside a try/catch and wait for registration;
failure closes with `1008 REGISTRATION_FAILED`. P-13 is closed.

### P-14 Hono usage

The branch uses Hono 4.13.16. Hono 5.0.1 is current: it moves runtime
adapters to separate packages, makes `c.req.json()` return `unknown`, and makes
`c.req.query()` values `string | undefined`. The error handler signature must
be checked against the installed version; the baseline uses the `(err, c)`
signature exposed by 5.0.1.

Path parameters (`sparkId`, `roomId`, `conversationId`, `callId`, `userId`) are
read with `c.req.param()` without Valibot. Query parameters are parsed with a
manual `v.safeParse` in one route and ignored elsewhere. Each feature router
installs the same auth middleware, and the root app has no `notFound` handler,
so unknown routes return Hono's default text, not the documented error shape.

The baseline applies auth once at the protected router boundary, validates
body, params, and query through one helper, and registers a structured
not-found handler.

M7 follow-up: the route uses the `@hono/node-server` `upgradeWebSocket` with a
`ws` server passed through `serve({ websocket })`. The submitted
`@hono/node-ws` dependency is deprecated by the Hono docs and is removed; `ws`
moves to runtime dependencies.

### P-15 Rate limits

No route has a rate limit. Auth challenges, queue joins, decisions, message
sends, and report creation are all unauthenticated in the sense that an
authenticated client can call them without a bound. `TARGET.md` and
`CODING_CONVENTION.md` require rate limits for exactly these operations. The
next slices need a store-backed limiter keyed by user and route, with a clear
retry response.

M9 follow-up: `lib/rate-limiter.ts` and `middleware/rate-limit.ts` enforce
per-user/route limits on auth, queue join, decisions, messages, and reports
with `429 RATE_LIMIT_EXCEEDED` and `Retry-After`. P-15 is closed for local/in-memory
runtime; F10 owns shared staging store wiring.

### P-16 Logging

`middleware/error.ts` logs the raw error object with `console.error`. Error
objects can carry request bodies, provider responses, or SDP text in their
properties and stack. The rule is ids and outcomes, never tokens, SDP, ICE
candidates, message bodies, or media. The baseline extracts only name, message,
and stack from an `Error`, and never logs request headers or bodies.

M9 follow-up: `middleware/request-logger.ts` and `lib/logger.ts` log only
request ids, route paths, status codes, durations, outcomes, and entity ids;
headers, bodies, tokens, SDP, ICE candidates, birth dates, and media are
excluded and covered by `observability.test.ts`. P-16 is closed.

### P-17 Types and schema drift

The branch defines the same user, profile, spark, room, and conversation shapes
three times: in `domain/*.ts`, in Firestore Valibot schemas, and in route
Valibot schemas. The three copies already disagree (`ageYears`, Date mode
fields, snake_case storage). There are 199 JSDoc lines for a codebase that asks
for minimal comments. `app.ts` also parses `c.get("auth")` again with a Valibot
schema even though the context type already guarantees it, which hides the real
boundary.

The baseline uses one type per concept and parses only external input.

Refactor follow-up: Valibot schemas live in `src/schemas` by purpose and the
typed Hono context lives in `src/context`; routes, services, and lib modules no
longer define schemas. P-17 remains open for Firestore adapter schema alignment.

F5 follow-up: the Spark and decision physical schemas live in
`src/schemas/firestore-spark.schema.ts` and map explicitly to the domain records
in `src/repositories/firebase/spark-documents.ts`. The default decision window is
defined once in `domain/decision.ts` and reused by env parsing and the adapter.
P-17 remained open for room persistence.

F6 follow-up: the friendship, block, conversation, and report physical schemas
live in `src/schemas/firestore-social.schema.ts` and map explicitly to the domain
records. F7 adds message schemas; F8 adds room and call schemas, so P-17 is closed.
F7 review follow-up: the message SDK types and `FirestoreMessageDocument` surface through `src/types/firebase.ts` and the barrel, and the Firestore query reuses `MessageCursorSchema`.

### P-18 File structure

Firebase and in-memory implementations live in the same repository file, so a
contributor cannot open the persistence layer without reading provider code.
`RoomRepository` also owns direct calls, `SfuTokenGrant` lives in
`room-service.ts`, and services import `HttpError` from `middleware/error.ts`,
which points the dependency arrow from services back into HTTP.

The next slices should separate ports (`repositories/*-repository.ts`) from
adapters (`repositories/firebase/*`), move SFU issuance to `realtime/sfu.ts`,
and keep services independent of Hono types.

F2 follow-up: the Firebase Auth adapter lives under `src/repositories/firebase`,
with the provider-neutral `TokenVerifier` still in domain and no Hono type in the
adapter.

F3 follow-up: the user/profile Firestore adapters are isolated in
`src/repositories/firebase`.

F4 follow-up: the Realtime Database queue and presence adapter is isolated in
`src/repositories/firebase/queue-repository.ts` and `realtime-records.ts`,
backed by `src/schemas/realtime-database.schema.ts`.

F5 follow-up: the Firestore Spark and decision adapters are isolated in
`src/repositories/firebase/spark-repository.ts`, `decision-repository.ts`, and
`spark-documents.ts`, backed by `src/schemas/firestore-spark.schema.ts`.

F6 follow-up: the Firestore friendship, block, conversation, report, and
cross-collection transaction adapters are isolated in `src/repositories/firebase/*`
backed by `src/schemas/firestore-social.schema.ts`.

M8 follow-up: `CallRepository` and `src/realtime/sfu.ts` complete the split; F8
adds the Firestore room/call adapters. P-18 is closed.

### P-19 Vitest

The branch has 7 test files and 15 tests for twelve product areas. Several
refusal paths exist: an underage `403`, an invalid age range `400`, a sixth-room
`409`, and a chat-after-block `403`. The suite is still thin: a single long
happy-path flow carries most of the coverage, and there are no tests for
decision windows, room membership races, unauthorized reports, idempotency
conflicts, malformed frames, or the not-found shape. `tsconfig.json` excludes
`src/**/*.test.ts` and there is no test tsconfig, so test type errors are
invisible. There is no Vitest config and no coverage report.

The baseline adds `vitest.config.ts`, `tsconfig.test.json`, typechecks tests,
and covers 96.96 percent of statements with 27 tests.

F2/F3 follow-up: tests live under `apps/server/tests`, the test tsconfig
typechecks them, and 157 unit/request plus 28 emulator tests cover auth, profile,
and Firestore adapters.

### P-20 Data and cursor issues

`evaluateRoomJoin` trusted stored `room.maxParticipants` instead of clamping
to `Math.min(room.maxParticipants, MAX_ROOM_PARTICIPANTS)`, and the message
cursor used `sent_at` alone rather than a stable `(sentAt, id)` pair.

M5 follow-up: `domain/conversation.ts` and `message-repository.ts` use a
strictly validated base64url cursor over `(sentAt, messageId)` ordered
descending without skipping equal timestamps. F7 owns the Firestore index.

M6 follow-up: `domain/room.ts` and `room-repository.ts` clamp positive room
capacity between `MIN_ROOM_PARTICIPANTS` (3) and `MAX_ROOM_PARTICIPANTS` (5) and
reject the 6th participant with `ROOM_FULL`. Non-positive or non-finite stored
values resolve to `0` and accept no joins. P-20 is closed for M6; F8 owns the
Firestore transaction.

M6 review follow-up: the in-memory adapter demotes an `active` room to `created`
when fewer than three active participants remain, and `getRoom` authorizes only
active participants, so a blocked or departed member cannot keep reading the
participant list.

### P-21 Age data

`verifyAge` accepts a new date of birth on every call and returns the whole
`UserRecord` in the response. No birth date is stored, so the gate has no
immutable record and a retry can supply a different date. The next slice should
treat the birth date as private server data, reject a second, different value
with `DATE_OF_BIRTH_IMMUTABLE`, and return a public user DTO without it.

M1 follow-up: the age gate stores the birth date privately, returns a public
DTO without it, and rejects a different retry with `DATE_OF_BIRTH_IMMUTABLE`.
The repository `save` returns the same conflict instead of overwriting a
verified date, which closes the concurrent retry race for the in-memory
adapter. F3 must enforce the rule inside a Firestore transaction. P-21 is
closed for M1; the Firestore adapter remains the open handoff.

### P-22 to P-30 Cleanup items

- P-22: request ids are sliced to 128 characters but not pattern-checked; the
  error body omits `requestId` when the middleware has not run.
  P-22 follow-up: the request id is pattern-checked and regenerated when unsafe,
  and the structured error body carries the middleware id. The app and error
  tests cover valid, unsafe, and 404 ids.
- P-23: the welcome text mentions Hono on Vercel.
- P-24: `.postman/resources.yaml` contains a workspace id and
  `postman/globals/workspace.globals.yaml` is empty.
- P-25: the submitted `RoundedSelect.cs` disposal change had no regression test
  and used the same deferred pattern the finding warned about. This revision
  reverts it; open a focused `fix/...` change with a failing test.
- P-26: use Hono 5.0.1, keep `firebase-admin` server-only for F2, align
  `@types/node` with the Node 24 runtime, and keep one lockfile per workspace.
- P-27: `CODEBASE.md` described a two-test scaffold while the branch had a full
  API; docs must match the branch.
- P-28: add `secureHeaders`, a body-size limit, and a JSON content-type policy.
  M9 follow-up: `app.ts` and `middleware/request-hardening.ts` install
  `secureHeaders()`, `createBodyLimitMiddleware`, and `jsonContentTypeMiddleware`
  on `/api/v1/*` with structured Vietnamese `413`/`415` errors. P-28 is closed.
- P-29: presence leases must expire.
  F4 follow-up: the Realtime Database adapter writes `expires_at`, purges stale
  presence on read, and registers `onDisconnect().remove()`.
  M7 follow-up: the hub renews leases on connect, ping, and heartbeat, sweeps
  idle sockets with `4000 IDLE_TIMEOUT`, caps sockets per user, and marks users
  offline on close or timeout. A signal burst persists at most once per half
  lease while still extending the in-memory lease. P-29 is closed at the
  transport layer; F4 still selects the presence adapter.
- P-30: batch friend profiles, presence, and conversation block checks.
  F4/M4 follow-up: `listFriends` batches users and profiles. M7 adds
  `GET /api/v1/friends/presence`, which resolves presence and block checks in
  parallel but still issues one repository read per friend. M5
  `listConversations` still calls `blocks.isBlocked` per conversation. P-30
  stays open for a batch block-check port in M5.

## Target comparison

| #   | `TARGET.md` acceptance criterion                            | Submitted branch                 | Owner next               |
| --- | ----------------------------------------------------------- | -------------------------------- | ------------------------ |
| 1   | Join queue and pair two local users                         | Partial, no auth                 | Carliouz M3              |
| 2   | Live video starts immediately                               | Missing                          | Desktop/media track      |
| 3   | Text chat alongside video                                   | M5 chat in-memory                | Desktop media M8         |
| 4   | Mute, camera off, leave without confirmation                | Client demo only                 | Desktop track            |
| 5   | Private connect decision                                    | M4 in-memory                     | Carliouz M8              |
| 6   | Mutual yes creates exactly one friendship                   | M4 in-memory, F6 adapter         | Carliouz M8              |
| 7   | One-sided yes creates no friendship and no event            | M4 in-memory                     | Carliouz M8              |
| 8   | Friend message and direct call                              | M5 chat, M7 signaling/presence   | Carliouz M8              |
| 9   | Block prevents matching and messaging immediately           | M4/M5 in-memory, F6 adapter      | Carliouz M8              |
| 10  | Date mode matches explicit fields and skip returns to queue | Broken by P-04 and P-05          | Carliouz M3 + iamzyzy F4 |
| 11  | Room accepts 3 to 5, rejects sixth, emits join and leave    | M6 in-memory, F8 storage pending | iamzyzy F8               |
| 12  | Block removes the blocked person from a Room immediately    | M6 in-memory, F8 storage pending | iamzyzy F8               |
| 13  | Request-level tests for every transition                    | 405 server tests, 61 emulator    | All slices               |

Rows 2 and 4 need the Windows client, WebView2, WebRTC, and SFU/TURN tracks,
which this server and Firebase plan does not cover; `PROBLEMS-TASKS.md` covers
the contracts those tracks consume, not end-to-end media.

## What changed in this revision

- Removed Firebase adapters, rules, indexes, Postman artifacts, and the
  `firebase-admin` dependency; upgraded Hono to 5.0.1.
- Added the typed `AppEnv` context, `AppError`, a bounded logger, a validated
  request id, a structured 404, one protected-router boundary, and Valibot body,
  path, and query parsing with Vietnamese issue messages.
- Added a development-only token verifier gated by `ALLOW_DEV_AUTH` and the test
  tsconfig, Vitest config, and coverage thresholds.
- Reverted the unrelated `RoundedSelect` change and updated `CODEBASE.md`.
