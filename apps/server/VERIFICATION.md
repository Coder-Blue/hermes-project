# Firebase data layer verification

Date: 2026-12-10. Scope: `apps/server` only.

## Static gate and build

Run from the repository root with root/server dependencies installed:

```text
pnpm quality
oxlint apps/server/src apps/server/*.ts
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.tests.json
Line budget: OK (153 owned files at or below 500 lines)
Emoji audit: OK (171 text files scanned)
EXIT 0

pnpm exec oxlint apps/server/src apps/server/test
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

git diff --check
EXIT 0
```

## Unit and existing route tests

```text
pnpm --dir apps/server test
Test Files  5 passed (5)
Tests       57 passed (57)
EXIT 0
```

Coverage includes environment isolation, unsafe emulator/cloud settings, Storage
host agreement, client ownership/cleanup, profile validation and protected fields,
provider-error sanitization and App Check app allowlisting. The existing Hono
welcome/health tests still pass; no feature HTTP route was added.

## Auth, database and Storage integration

Requirements: Java 21+, Node.js 24 and installed server dependencies. Set
`JAVA_HOME`/`PATH` if Java 21 is not the default. Stop other emulator suites first.

```text
pnpm --dir apps/server test:firebase
Starting emulators: auth, firestore, database, storage
Detected demo project ID "demo-hermes"
Test Files  12 passed (12)
Tests       37 passed (37)
Script exited successfully (code 0)
Shutting down emulators.
EXIT 0
```

The final serialized run took 67.25 seconds. Workflow tests use a thirty-second
per-test timeout for multiple emulator round trips and transaction contention;
unit tests retain their normal timeout. The pinned Firebase CLI works with the
prepared Java 21 runtime and warns that CLI 16 will require newer Java. No live
Firebase billing, Storage setup or deployment was performed.

Verified scenarios:

- Verified Auth identities, 18+ eligibility, wrong/expired/revoked sessions,
  recent reauthentication and secret-bound device authentication.
- Global revocation avoids repeated provider effects; stopped-worker recovery
  clears an interrupted processing state under moderator authorization.
- Concurrent mutual Connect creates one friendship/conversation; one-sided choices
  remain private, old decisions cannot restore a removed friendship, and no-op
  receipts do not request duplicate transition events.
- Active-user locks, repeated-pair refusal, deadline-based Spark expiry and
  authoritative queue claims/cancellation, including unavailable mirror cleanup.
- Spark/direct/room text chat, scoped cursor pagination, delivery/read receipts,
  conversation indexes and expiring typing/presence.
- Friend-only calls, callee authorization and access removal with friendship.
- Server-owned room membership, concurrent final slot, owner controls and cap five.
- Blocking stops durable access, ends pair resources, evicts room members and
  invalidates stale leases without deleting newer ones on an old retry.
- Durable stop effects remain available during Realtime Database outages;
  pending cleanup can be retried by internal jobs.
- Visible-context reports, high-priority minor reports, moderator-only restrictions
  and invalidation of old device sessions after account restoration.
- Opt-in Date settings stay private and only matchable fields reach the matcher.
- Exit facts/cooldown persistence, validated private avatar upload/read and
  default-deny rules for anonymous and authenticated direct Firebase clients.

## Test-first evidence

New test files initially failed on missing account, room, chat, call, safety,
Date, realtime, avatar, moderation and App Check implementations. New Storage
configuration cases failed before the corresponding validation existed. Earlier
configuration tests produced:

```text
Test Files  1 failed (1)
Tests       22 failed (22)
Error: Firebase configuration is not implemented
```

The expanded emulator suite exposed queue paging/isolation failures,
workflow timeouts, unsafe initial-null RTDB transaction assumptions and offline
cleanup behavior. The final queue uses cursor-based key ordering and authoritative
Firestore intent. The assertions were preserved; workflow timeouts were adjusted
for realistic multi-operation emulator tests. Independent review also drove the
queue-cancel race, repeated-decision, expiry, friendship/call, device-binding and
stale cleanup fixes recorded in the integration tests.

## Real project connectivity

The owner provided project `hermes-project-209b6`, its Realtime Database URL and
an external credential path. The JSON key was not copied into the repository or
printed. The ignored `.env.production` references the external path.

The final read-only probe used `node --env-file=.env.production --import tsx
--input-type=module` from `apps/server`, created clients, read
`firestore.doc("_health/firebase")` and `database.ref("_health/firebase")` using
`Promise.allSettled`, printed only service outcomes and closed all clients:

```text
Firestore: READ_OK (no data displayed, no writes)
Realtime Database: READ_OK (no data displayed, no writes)
EXIT 0

git check-ignore apps/server/.env.production
apps/server/.env.production
EXIT 0

Source/config changes outside apps/server: 0
```

Cloud writes, cloud Auth flows, App Check providers, live Storage, rule/index
publishing and backup/restore are not covered by this read probe. All write and
scenario testing above targets demo emulators.

## Independent review and limits

A separate reviewer instance inspected the expanded diff and independently passed
quality, expanded test-directory lint, 57 unit tests, build and diff/scope checks.
It identified correctness issues which were fixed and rechecked. The final
emulator result above is the author's serialized run, not an independent claim.

The reviewer closed its last outstanding gates on the final files:

```text
pnpm exec oxlint apps/server/src apps/server/test
EXIT 0
pnpm format:check
All matched files use the correct format.
Finished in 32ms on 57 files
EXIT 0
pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
git diff --check
EXIT 0
```

The data facade is ready for the API/realtime owners. It does not wire their HTTP
routes, Windows screens, WebRTC/SFU shutdown, moderation policy or App Check
provider. Those integration/release requirements and operator recovery/retention
preconditions are documented in API_INTEGRATION.md and FIREBASE_OPERATIONS.md.
C# checks are inapplicable; Graphify regeneration was omitted to honor the user's
restriction to `apps/server`. No skills or root source/config files were changed.
