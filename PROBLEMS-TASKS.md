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

- [x] Add `@hono/node-ws`, a hub, and a versioned frame contract.
- [x] Validate every inbound frame with Valibot; bound SDP and candidate sizes.
- [x] Authorize every offer, answer, candidate, and room signal against
      membership.
- [x] Catch every promise; close the socket on registration failure.
- [x] Add presence leases and idle timeout; expire a silent client.
- [x] Test invalid JSON, invalid schema, unauthorized sender, and room signal.
- [x] Document that SDP, ICE candidates, and tokens never reach logs.

Evidence: `pnpm quality`, `pnpm --dir apps/server test`,
`pnpm --dir apps/server test:coverage`, `pnpm --dir apps/server build`.
