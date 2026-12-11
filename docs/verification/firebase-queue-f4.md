# F4 verification on the merged M3 server base

Date: 2026-12-11. Branch: `feat/firebase-f4`.
Merged base: `origin/main` at `8c2f574` (PRs 28, 31, 33, 34, 35, and 36).

## Test-first evidence

Unit and emulator tests (`realtime-records.test.ts`, `realtime-queue.test.ts`,
and `realtime-queue.emulator.test.ts`) were written before the schema and
adapter files existed. The initial targeted Vitest run failed for the expected
missing modules:

```text
pnpm --dir apps/server exec vitest run tests/firebase/realtime-records.test.ts tests/firebase/realtime-queue.test.ts
FAIL tests/firebase/realtime-queue.test.ts
Error: Cannot find module '../../src/repositories/firebase/queue-repository.js'
FAIL tests/firebase/realtime-records.test.ts
Error: Cannot find module '../../src/repositories/firebase/realtime-records.js'
Test Files 2 failed (2)
EXIT 1
```

## Final author gates

```text
pnpm quality
$ oxlint apps/server/src apps/server/tests apps/server/*.ts
Found 0 warnings and 0 errors.
$ oxfmt --check "apps/server/**/*.{ts,json}" "*.json" "scripts/**/*.mjs"
All matched files use the correct format.
$ pnpm --dir apps/server typecheck
$ tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
$ node scripts/check-lines.mjs
Line budget: OK
$ node scripts/check-emoji.mjs
Emoji audit: OK
EXIT 0

pnpm --dir apps/server test:coverage
Test Files 23 passed (23)
Tests 200 passed (200)
Statements 92.82%; branches 89.18%; functions 96.42%; lines 92.69%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files 4 passed (4)
Tests 37 passed (37)
Script exited successfully (code 0)
```

The 37 emulator tests comprise 4 F1 rule tests, 8 F2 Auth tests, 16 F3 Firestore
tests, and 9 F4 Realtime Database tests:
- all 4 unmodified `runQueueRepositoryContractTests` cases against the real
  Realtime Database emulator (`demo-hermes-f4-tests`);
- a two-client (`dbA` vs `dbB`) concurrent `claim` race proving at most one
  caller wins and no queue node survives;
- an abrupt dropped-connection test (`goOffline()`) proving `onDisconnect`
  clears `presence/<uid>` before its lease expires;
- a TTL expiry-on-read test proving stale queue and presence nodes are excluded
  and purged from Realtime Database with zero leftover root nodes;
- a corrupt-record redaction test;
- a two-server M3 `/api/v1/spark/queue` HTTP match test backed by F3 Firestore
  and F4 Realtime Database adapters.

Protected leader and client files remain untouched (`git diff --exit-code` = 0).
Default `createApp()` composition remains in-memory until Carliouz's handoff.

## Independent review

Date: 2026-12-11. Reviewer session separate from the author.

The branch is one commit on top of current `main` (`8c2f574`), so no rebase was
needed; `git rev-list --left-right --count origin/main...HEAD` reported `0 1`.
The adapter matches the current structure: physical schemas live in
`src/schemas`, the Firebase adapter lives in `src/repositories/firebase`, tests
live under `tests/firebase`, and no Hono, client, or domain file changed.

Reviewed behavior:

- `claim` and `dequeue` share one conditional transaction. A stale record is
  deleted but reports `false`; a valid record reports `true` for exactly one
  caller. The unit adapter and the emulator agree.
- `setPresence` registers `onDisconnect().remove()` before the online write and
  cancels it on an offline write. The emulator drop test proves automatic
  cleanup.
- `listWaiting`, `claim`, `dequeue`, and `getPresence` compare `expires_at` with
  the injected clock and purge stale nodes through transactions that abort if a
  fresh write replaced them.
- Path segments, TTL values, and write records fail with `400` before I/O;
  corrupt records and provider faults fail with `503` without payload detail.
- The emulator run covers the two-client claim race, dropped connection, TTL
  expiry, corrupt-record redaction, and the M3 HTTP match flow across two servers
  backed by F3 and F4.

One test assertion checked `disconnectArmed.has("bob")` instead of the presence
path; the duplicate wrong-path assertion was removed. No production behavior
changed during review.

P-29 is addressed at the adapter layer by the lease and `onDisconnect` cleanup.
M7 still owns heartbeat, WebSocket renewal, and idle timeout, and default
composition remains F10, so P-29 is not closed end to end.

## Independent gate output

```text
pnpm quality
oxlint: clean (0 warnings, 0 errors)
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (201 owned files at or below 500 lines)
Emoji audit: OK (221 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  23 passed (23)
Tests       200 passed (200)

pnpm --dir apps/server test:coverage
Statements 92.83% (829/893); Branches 89.18% (536/601)
Functions 96.42% (189/196); Lines 92.7% (813/877)

pnpm --dir apps/server build
EXIT 0; dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator (Temurin 21.0.13.1, project demo-hermes)
Test Files  4 passed (4)
Tests       37 passed (37)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
0 Warning(s), 0 Error(s)

dotnet test apps/client/client.slnx
Passed: 119; Failed: 0; Skipped: 0
```

CI on `10a30c4`: `ts-lint`, `vitest-server-tests`, `firebase-emulator-tests`, and
`csharp-lint` all passed.
