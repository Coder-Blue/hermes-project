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
