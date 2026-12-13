# Contributor tasks after PR 26

This file is the working agreement between the two server contributors. It
turns `PROBLEMS.md` into ordered, testable work. It is intentionally separate
from `PROBLEMS.md` so the review record stays stable while the task list
changes.

Owners:

- Carliouz: Hono routes, middleware, services, domain rules, Valibot schemas,
  Vitest request and domain tests, in-memory adapters.
- iamzyzy: Firebase project setup, Auth adapter, Firestore and Realtime Database
  adapters, security rules, emulator tests, indexes, staging configuration.

Both: review each other's slices. The reviewer must not be the author.

## Scope

This plan covers two tracks only: the Hono server (Carliouz) and Firebase
persistence (iamzyzy). It does not cover:

- Windows client integration: typed HTTP client, session and queue UI, decision
  UI, chat, friends, and rooms.
- WebView2 and WebRTC media, SFU group media, and TURN credentials.
- Moderation operations: repeated-report escalation, suspension, and
  suspected-minor priority.

Those need separate milestones and owners before the first-slice walkthrough.
M7 and M8 provide server signaling and call state only; they do not implement
media. M9 is a release gate before any external staging exposure, not optional
polish.

The `RoundedSelect` dispose fix was reverted from this pull request. Open a
focused `fix/...` change with a failing regression test before restoring it.

## Milestones

| Milestone | Owner    | Outcome                                                      | Depends on | Gate                                          |
| --------- | -------- | ------------------------------------------------------------ | ---------- | --------------------------------------------- |
| M0        | Carliouz | Minimal Hono 5 base, Firebase removed, docs and tasks        | none       | `pnpm quality`, 27 tests, PR 26 review        |
| M1        | Carliouz | Auth boundary, session bootstrap, 18+ gate, repository ports | M0         | request tests, age-gate table tests           |
| M2        | Carliouz | Profile and Date mode settings                               | M1         | request tests, no sensitive inference         |
| M3        | Carliouz | Queue, match, Date mode selection, skip                      | M1, M2     | domain table tests, queue race test           |
| M4        | Carliouz | Decisions, friendship, block, report                         | M1, M3     | exactly-once friendship, no rejection event   |
| M5        | Carliouz | Conversations, messages, read state                          | M4         | cursor tests, block refusal tests             |
| M6        | Carliouz | Rooms, cap, join and leave events, block eviction            | M4         | five-person cap, sixth rejected               |
| M7        | Carliouz | WebSocket registration, presence, signaling relay            | M3, M6     | authorized and unauthorized frame tests       |
| M8        | Carliouz | Direct calls, ringing timeout, SFU grant boundary            | M4, M7     | call state tests, block during ring           |
| M9        | Carliouz | Rate limits, body limits, security headers, structured logs  | M1 to M8   | limiter tests, log redaction review           |
| F1        | iamzyzy  | Firebase project, emulators, environment schema              | M0         | emulator starts, env validation test          |
| F2        | iamzyzy  | Auth token verifier adapter                                  | M1         | verifier contract test, revoked token test    |
| F3        | iamzyzy  | User and profile Firestore adapters                          | M1, M2     | repository contract suite, private birth date |
| F4        | iamzyzy  | Queue and presence in Realtime Database                      | M3         | atomic claim test, TTL and onDisconnect test  |
| F5        | iamzyzy  | Spark sessions and decisions in Firestore                    | M3, M4     | transaction test, duplicate decision test     |
| F6        | iamzyzy  | Friendship and block transactions                            | M4         | unique pair test, block rollback test         |
| F7        | iamzyzy  | Conversations and messages, indexes, cursors                 | M5         | stable cursor test, composite index test      |
| F8        | iamzyzy  | Rooms, participants, calls                                   | M6, M8     | cap transaction test, eviction test           |
| F9        | iamzyzy  | Security rules and emulator coverage                         | F3 to F8   | rules tests deny direct writes                |
| F10       | iamzyzy  | Staging integration and observability                        | F2 to F9   | smoke run, no secret in logs                  |

The milestone order is a dependency order, not a calendar promise. A milestone
is done only when its acceptance tests and evidence are in the pull request.

## Carliouz TODO

### M0: base Hono setup (this pull request)

- [x] Keep a minimal Hono 5 application factory with `/health`,
      `/api/v1/status`, and `/api/v1/auth/session`.
- [x] Add `AppEnv`, `AppError`, request-id, error, not-found, auth, and Valibot
      middleware.
- [x] Add a development-only token verifier controlled by `ALLOW_DEV_AUTH`;
      fail startup in production.
- [x] Remove Firebase files, configuration, and dependency.
- [x] Add Vitest config, test typecheck, 27 tests, and coverage thresholds.
- [x] Upgrade Hono, TypeScript, Vitest, oxlint, oxfmt, and Lefthook.
- [x] Record findings in `PROBLEMS.md` and work in this file.

Evidence: `pnpm quality`, `pnpm --dir apps/server test`,
`pnpm --dir apps/server test:coverage`, `pnpm --dir apps/server build`.

### M1: auth boundary and age gate

Outcome: a client can present a token, bootstrap a session, and pass the 18+
gate. Persistence stays behind ports.

- [x] Define `UserRepository` in `src/repositories/user-repository.ts` with
      `findById`, `findByIds`, and `save`; add an in-memory adapter.
- [x] Make `save` return `BIRTH_DATE_IMMUTABLE` instead of overwriting a
      verified birth date, including under concurrent requests.
- [x] Add a repository contract test suite that every adapter must pass.
- [x] Add `UserRecord` with a private `birthDate` and a `toPublicUser` mapper
      that never exposes it.
- [x] Add `POST /api/v1/auth/verify-age` with `DateOfBirthSchema` and
      `DisplayNameSchema`.
- [x] Reject a second, different birth date with `DATE_OF_BIRTH_IMMUTABLE`;
      accept the same date as an idempotent retry.
- [x] Enforce `MINIMUM_USER_AGE = 18` with the injected clock; table-test leap
      days, the exact birthday, and future dates.
- [x] Return `PublicUser` from every auth response.
- [x] Test suspended accounts, missing tokens, invalid tokens, concurrent
      birth-date writes, control characters, and malformed dates.
- [x] Keep `TokenVerifier` provider-neutral; do not import Firebase.

Acceptance: auth and age tests pass for the in-memory adapter; no birth date in
any response; `GET /api/v1/auth/session` returns `needsAgeVerification`.

Evidence: `pnpm quality`, `pnpm --dir apps/server test`,
`pnpm --dir apps/server test:coverage`, `pnpm --dir apps/server build`.
Review record: `docs/verification/pr-28-review.md`.

Handoff: when M1 merges, iamzyzy starts F2 and F3. F3 must pass the same
repository contract suite against the Firestore emulator and enforce the birth
date conflict inside its transaction.

### M2: profile and Date mode settings

- [x] Add `ProfileRepository` with `findByUserId`, `findByUserIds`, and `save`.
- [x] Add `GET /api/v1/profile` and `PATCH /api/v1/profile` with strict Valibot
      objects; reject unknown fields.
- [x] Validate the age range as a pair, not two independent fields.
- [x] Accept only explicit Date mode fields: interests, gender, languages, and
      smoking preference.
- [x] Never infer a trait or return a compatibility score.
- [x] Test partial updates, empty values, invalid ranges, and suspension.
- [x] Add profile contract tests for the in-memory adapter.

Evidence: `pnpm quality`, `pnpm --dir apps/server test`,
`pnpm --dir apps/server test:coverage`, `pnpm --dir apps/server build`.
Review record: `docs/verification/pr-31-profile.md`.

Handoff: when M2 merges, iamzyzy implements F3 profile persistence. Carliouz
switches composition behind an environment flag after the adapter passes. F3
must run the profile contract suite against the Firestore emulator and use a
transaction for read-modify-write updates.

### M3: queue, match, Date mode, skip

- [x] Add `QueueRepository` with `enqueue`, `dequeue`, `claim`, `listWaiting`,
      `setPresence`, and `getPresence`.
- [x] Make `claim` atomic: it returns true only for the caller that removed the
      entry.
- [x] Add a pure `matching.ts` domain module; pass a `Clock` and an injected id
      source.
- [x] Store privacy-safe queue entries: user id, joined time, Date mode flag.
- [x] Load candidate profiles and users in batches, not one query per row.
- [x] Date mode must use both users' explicit preferences, apply no filters for
      fields a user left unmatched, and must not fall back to an incompatible
      candidate.
- [x] Keep a skip idempotent and silent; no rejection event.
- [x] Test blocked pairs, self, duplicate join, one active Spark, and the
      claim race.
- [x] Add a cooldown after repeated immediate leaves.

Acceptance: two local users match with one claim; a Date mode mismatch stays
queued; no queue entry survives a match.

Evidence: `pnpm quality`, `pnpm --dir apps/server test` (21 files, 176 tests),
`test:coverage` (92.66%), `test:emulator` (28 tests), and `build`.

Handoff: when M3 merges, iamzyzy starts F4 and F5. Carliouz must publish the
repository contract tests before F4 starts.

### M4: decisions, friendship, block, report

- [x] Add `SparkRepository` and `DecisionRepository` ports with in-memory
      adapters and contract tests.
- [x] Require `state === "ended"` before a decision.
- [x] Add a product-approved `DECISION_WINDOW_SECONDS`; test the boundary with
      the injected clock.
- [x] Bind the idempotency key to a request fingerprint; reject reuse with
      `IDEMPOTENCY_KEY_REUSED`.
- [x] Add TTL and a size bound to the idempotency store.
- [x] Create exactly one friendship and one conversation for mutual acceptance.
- [x] Return no partner decision and no rejection reason.
- [x] Make block bidirectional in effect, immediate, and idempotent.
- [x] Remove the friendship in the same block request path; F6 proves the
      Firestore transaction.
- [x] Expose room eviction and end an active Spark on block; M6 wires rooms.
- [x] Emit a `friend.removed` event on removal.
- [x] Authorize report targets and attached Spark ids; reject self-reports.
- [x] Test one-sided acceptance, duplicate acceptance, blocked mutual
      acceptance, double block, and unauthorized reports.

Evidence: `pnpm quality`, `pnpm --dir apps/server test`,
`pnpm --dir apps/server test:coverage`, `pnpm --dir apps/server build`.

Handoff: when M4 merges, iamzyzy starts F6. F6 must prove the friendship pair is
unique with a deterministic document id and a transaction.

### M5: chat

- [x] Add `ConversationRepository` and `MessageRepository` ports with
      in-memory adapters and contract tests.
- [x] Filter conversations by active friendship and block state before returning.
- [x] Use an opaque cursor over `(sentAt, messageId)`; test equal timestamps.
- [x] Mark messages read only for the recipient; emit `chat.read`.
- [x] Add delivery state when the recipient acknowledges receipt.
- [x] Enforce membership, friendship, and block on every read and write.
- [x] Test pagination, invalid cursors, non-member access, and blocked sends.

Handoff: when M5 merges, iamzyzy starts F7 with the composite index and the Firestore conversation filter.

### M6: rooms

- [x] Add `RoomRepository` with room/participant operations and contract tests.
- [x] Enforce a 3-to-5 capacity, clamp stored values, and reject the 6th with `ROOM_FULL`.
- [x] Emit join/leave events only to joined participants and evict blocked pairs on block.
- [x] Test 5 joins, 2-person `created`, 3-person `active`, 6th rejection, owner-only end, ended-room join, post-leave demotion, blocked conflict, and blocked or departed read refusal.
- [x] Owner leave transfers ownership to earliest active member, or ends room when last leaves.

Handoff: when M6 merges, iamzyzy starts F8 room and participant storage.
Evidence: `docs/verification/pr-45-m6.md`.

### M7: realtime signaling

- [x] Add the `@hono/node-server` built-in `upgradeWebSocket`; `@hono/node-ws` is deprecated and absent.
- [x] Validate every frame with Valibot; bound SDP and ICE, including empty end-of-candidates.
- [x] Authorize every offer, answer, candidate, and room signal against membership.
- [x] Catch every promise, close on registration failure, and queue pre-registration frames.
- [x] Add presence leases, idle timeout, connection cap, and throttled presence writes.
- [x] Test invalid JSON, invalid schema, unauthorized sender, room signal, cap, and presence writes.
- [x] Document that SDP, ICE candidates, and tokens never reach logs.

Handoff: when M7 merges, iamzyzy verifies the presence adapter against F4 and
adds staging connection limits. Evidence: `docs/verification/pr-47-m7.md`.

### M8: direct calls and SFU boundary

- [x] Add `CallRepository` with one active call per user.
- [x] Recheck block and friendship on accept.
- [x] Add a ringing timeout and the `missed` state.
- [x] Test self-call, duplicate call, decline, accept, end, and block during
      ring.
- [x] Define `SfuTokenIssuer`; a development issuer may return an opaque token,
      but it must not embed ids or claim verifiability.
- [ ] Replace the development issuer with the chosen SFU adapter before media
      launch.

Handoff: when M8 merges, iamzyzy implements F8 call persistence and the real SFU
token signer if the provider is selected. Evidence:
`docs/verification/pr-48-m8.md`.

### M9: hardening

- [x] Add rate limits for auth, queue join, decision, message, and report.
- [x] Add `secureHeaders`, a JSON content-type policy, and a body-size limit.
- [x] Add request duration and outcome logging with ids only.
- [x] Add a health check that reports dependency readiness without secrets.
- [x] Privacy review of every log line and response DTO (`docs/verification/pr-m9-hardening.md`).

## iamzyzy TODO

Firebase work starts only after the matching Carliouz port exists. Do not add a
Firebase adapter before its port and contract test suite exist.

### F1: Firebase project and emulators

- [x] Add a Firebase project owned by the Hermes staging environment.
- [x] Add `firebase.json`, `firestore.rules`, `firestore.indexes.json`, and
      Database rules in a dedicated Firebase change.
- [x] Add `firebase-tools` as a documented local tool, not a runtime dependency.
- [x] Add `.env.example` values for Auth, Firestore, and Database emulators.
- [x] Add a `pnpm firebase:emulators` command owned by iamzyzy.
- [x] Document emulator ports and seed data.

Local setup is verified; see `docs/FIREBASE.md` and `docs/VERIFICATION.md`.
Emulator values are in `.env.emulator.example`; `.env.example` holds the live
project's portable configuration. Neither example wires an Auth/data adapter.
At the owner's request, F1 now shares `feat/issue-1-auth-age-gate` with M1.
The owner supplied staging project `hermes-project-209b6`. Read-only CLI checks
confirmed access, ACTIVE state, and Firestore/Database in `asia-southeast1`.
No staging rules or indexes were deployed. The adapter switch is next.
At the owner's request, F1 runs its emulator suite in the dedicated
`firebase-emulator-tests.yml` workflow on every pull request and push to main.

Acceptance: `firebase emulators:start` works from a clean checkout; the app
starts against emulators with no production credential.

Handoff: when F1 merges, Carliouz adds the adapter switch and extends the F1 CI
job with the repository contract suite once the adapters exist.

### F2: Auth verifier adapter

- [x] Implement `TokenVerifier` with `firebase-admin/auth` in
      `src/repositories/firebase/auth-verifier.ts`.
- [x] Map uid, email, phone, and sign-in provider.
- [x] Reject revoked and expired tokens; test both.
- [x] Keep the Admin SDK server-only; never add a service account to the client.
- [x] Load credentials from the environment or a secret store.

F2 is prepared on the merged M1/M2 base, with all tests under `apps/server/tests`.
See `docs/verification/firebase-auth-current.md`; composition remains the handoff.

Handoff: when F2 merges, Carliouz removes the dev verifier from staging and runs
the auth request tests against the adapter.

### F3: user and profile Firestore adapters

- [x] Implement `UserRepository` and `ProfileRepository` against Firestore.
- [x] Store `birth_date` in the private user document; never return it.
- [x] Enforce birth date immutability inside the `save` transaction and return
      `BIRTH_DATE_IMMUTABLE`; run the shared repository contract suite.
- [x] Use `snake_case` only inside the adapter; map to domain types.
- [x] Use batched reads for `findByIds` and `findByUserIds`.
- [x] Add a Firestore emulator contract suite run.
- [x] Add the composite indexes the repository queries need.
- [ ] Add a transactional profile read-modify-write or field-mask update before
      `PERSISTENCE=firestore`; the current full-document `save` can lose
      concurrent patches.

No composite index is required for the implemented point/batch reads. The
adapter implementation is complete; the transactional profile composition gate
is the remaining unchecked item. Local evidence is in
`docs/verification/firebase-persistence-f3.md`; adapter selection is the
remaining handoff in `docs/FIREBASE-PERSISTENCE.md`.

Handoff: when F3 merges, Carliouz switches the in-memory composition to the
Firestore adapters behind `PERSISTENCE=firestore` and reruns M1 and M2.

### F4: queue and presence in Realtime Database

- [x] Implement `QueueRepository` with atomic `claim`.
- [x] Add `onDisconnect` presence and a lease timestamp.
- [x] Expire stale entries on read.
- [x] Test a two-client claim race and a dropped connection.
- [x] Keep durable history out of the Realtime Database.

Implemented on `feat/firebase-f4` behind the merged M3 `QueueRepository` port.
See `docs/FIREBASE-QUEUE.md` and `docs/verification/firebase-queue-f4.md`;
automatic server composition remains Carliouz's handoff.

Evidence: `pnpm quality` (201 owned files, 221 text files),
`pnpm --dir apps/server test` (23 files, 200 tests),
`pnpm --dir apps/server test:coverage` (92.83% statements),
`pnpm --dir apps/server build`, `pnpm --dir apps/server test:emulator`
(4 files, 37 tests). The emulator suite includes the M3 `/api/v1/spark/queue`
flow wired to F3 Firestore and F4 Realtime Database across two server instances,
so the handoff rerun is already covered; only the staging composition switch
remains for F10.

Handoff: when F4 merges, Carliouz runs M3 against the emulator and removes the
in-memory queue from staging.

### F5: Spark and decisions

- [x] Implement `SparkRepository` and `DecisionRepository`.
- [x] Use a transaction for match creation and decision reads.
- [x] Store one decision document per `(spark, user)`; reject duplicate writes.
- [x] Add the decision window timestamp to the session.
- [x] Test two simultaneous accepts and a duplicate decision.

Implemented on `feat/firebase-f5` behind the M3/M4 ports; see
`docs/FIREBASE-SPARK.md` and `docs/verification/firebase-spark-f5.md`.
Evidence: `pnpm quality`, `test:coverage` (32 files, 231 tests, 93.14%),
`build`, and `test:emulator` (5 files, 44 tests).

Handoff: when F5 merges, Carliouz runs M4 contract tests and verifies exactly
one friendship is created under concurrency.

### F6: friendship and block transactions

- [x] Use a canonical user pair id.
- [x] Create friendship and conversation in one transaction.
- [x] Write the block and remove the friendship in one transaction.
- [x] Ensure block reads see both directions.
- [x] Test double block, block after friendship, and rollback on failure.

Implemented on `feat/firebase-f6` behind the M4 ports plus
`social-transactions.ts`; see `docs/FIREBASE-SOCIAL.md` and
`docs/verification/firebase-social-f6.md`. Evidence: `pnpm quality`,
`test:coverage` (32 files, 228 tests, 91.89%), `build`, and `test:emulator`.

Handoff: when F6 merges, Carliouz runs M4 block and report tests and verifies
the `friend.removed` event still fires.

### F7: chat and messages

- [x] Store conversations and messages in Firestore subcollections.
- [x] Implement a stable cursor over `(sent_at, id)`.
- [x] Add the composite index for the message query.
- [x] Update `last_message_at` in the same write as the message.
- [x] Test equal timestamps and page boundaries.

Handoff: Carliouz wires F7 and reruns M5; P-30 batching needs a shared port.
Evidence and limits: `docs/verification/firebase-chat-f7.md`, `docs/verification/pr-44-f7.md`, `docs/FIREBASE-CHAT.md`.

### F8: rooms, participants, calls

- [x] Store rooms and participants; enforce the five-person cap in a transaction.
- [x] Store direct calls with one active call per user.
- [x] Test sixth-participant rejection and block eviction.
- [x] Add the SFU signer for the selected provider.

Implemented on `feat/firebase-f8` (`docs/FIREBASE-SESSIONS.md`, `docs/verification/firebase-sessions-f8.md`).
Handoff: when F8 merges, Carliouz runs M6 and M8 against the emulator.

### F9: security rules and emulator coverage

- [x] Deny all direct client writes.
- [x] Scope reads to the authenticated owner or participant.
- [x] Restrict Realtime Database presence to the owner and queue to the server.
- [x] Add emulator tests for allowed and denied reads and writes.
- [x] Review every rule against the repository access patterns.

Implemented on `feat/firebase-f9` (`docs/FIREBASE-RULES.md`, `docs/verification/firebase-rules-f9.md`); Carliouz marks staging readiness on merge.

### F10: staging integration
- [x] Deploy rules and indexes to staging.
- [ ] Run the client-to-server smoke flow against staging.
- [x] Verify no secret appears in logs, responses, or committed production files.
- [ ] Add dashboards for error codes and latency without request bodies.
- [ ] Record the run in `docs/VERIFICATION.md`.

Prep & deploy evidence (`hermes-project-209b6`): `docs/STAGING-F10.md`, `docs/verification/firebase-staging-f10.md`. Live smoke waits on staging composition.

## Handoff matrix

| When this lands | The other contributor must do this next                                    |
| --------------- | -------------------------------------------------------------------------- |
| M1              | iamzyzy starts F2 and F3; Carliouz publishes the repository contract suite |
| M2              | iamzyzy finishes F3; Carliouz switches profile composition                 |
| M3              | iamzyzy starts F4 and F5; Carliouz publishes the queue contract tests      |
| M4              | iamzyzy starts F6; Carliouz runs block and decision concurrency tests      |
| M5              | iamzyzy starts F7; Carliouz verifies cursor stability                      |
| M6              | iamzyzy starts F8 rooms; Carliouz verifies cap and eviction                |
| M7              | iamzyzy wires presence to F4; Carliouz verifies authorized frames          |
| M8              | iamzyzy wires calls and SFU; Carliouz verifies call transitions            |
| F2              | Carliouz removes dev auth from staging and reruns auth tests               |
| F3              | Carliouz switches profile composition and reruns M1 and M2                 |
| F4              | Carliouz reruns M3 against emulators                                       |
| F5              | Carliouz reruns M4 concurrency tests                                       |
| F6              | Carliouz reruns M4 block and report tests                                  |
| F7              | Carliouz reruns M5 pagination tests                                        |
| F8              | Carliouz reruns M6 and M8 tests                                            |
| F9              | Carliouz runs the staging readiness checklist                              |
| F10             | Both run the final acceptance walkthrough                                  |

## Branch and review protocol

- Branch names: `feat/issue-<id>-<slug>`, `fix/issue-<id>-<slug>`,
  `chore/issue-<id>-<slug>`.
- One milestone slice per pull request. Do not mix a model, a route, and a
  Firestore adapter unless the milestone table says they belong together.
- Tests come first. A bug fix starts with a regression test.
- Every pull request contains the command output listed in the evidence table.
- The reviewer is a different agent instance and checks the diff against
  `TARGET.md`, not only the tests.
- No suppressed lint rule, weakened assertion, secret, or `any`.

## Evidence table

| Gate              | Command                                                   |
| ----------------- | --------------------------------------------------------- |
| Lint              | `pnpm lint`                                               |
| Format            | `pnpm format:check`                                       |
| Typecheck         | `pnpm typecheck`                                          |
| File budget       | `pnpm check:lines`                                        |
| Emoji audit       | `pnpm check:emoji`                                        |
| Server tests      | `pnpm --dir apps/server test`                             |
| Coverage          | `pnpm --dir apps/server test:coverage`                    |
| Server build      | `pnpm --dir apps/server build`                            |
| Full static gate  | `pnpm quality`                                            |
| Client tests      | `dotnet test apps/client/client.slnx`                     |
| Client build      | `dotnet build apps/client/client.csproj -warnaserror`     |
| Emulator tests    | `pnpm --dir apps/server test:emulator` (owned by iamzyzy) |
| Emulator workflow | `.github/workflows/firebase-emulator-tests.yml`           |

## Open product decisions

These need a product owner decision before the matching slice closes:

1. Decision window duration after a Spark ends. Suggested default: 15 minutes,
   configurable by environment.
2. Birth date retention. It must stay private and be deleted or anonymized when
   an account is removed.
3. SFU provider and token format. The development issuer is not production
   ready.
4. Rate-limit backend. In-memory is acceptable locally; staging needs a shared
   store.
5. Message and report retention periods.
6. Owner leave behavior in a Room: decided in M6 -- transfer ownership
   deterministically to the earliest-joined active participant when active
   members remain, and automatically end the room when the last participant
   leaves.
7. Direct call ring timeout and missed-call behavior.

## Definition of done for every milestone

- [ ] The route validates body, path, and query with Valibot.
- [ ] The service enforces membership, age, block, and idempotency rules.
- [ ] The domain rule is pure and has table tests.
- [ ] The request has at least one success test and every refusal path test.
- [ ] The response contains Vietnamese copy and a stable error code.
- [ ] No token, SDP, message body, birth date, or media reaches a log.
- [ ] The in-memory adapter passes the repository contract suite.
- [ ] `pnpm quality`, coverage, build, and the relevant tests have visible
      output.
- [ ] `PROBLEMS.md` is updated if the change closes a finding.
