# F6 verification on the merged M4 server base

Date: 2026-12-12. Branch: `feat/firebase-f6`.
Merged base: `origin/main` at `369dd7e` (PRs 28, 31, 33, 34, 35, 36, 38, and 39).

## Test-first evidence

Unit and emulator tests (`firestore-social-documents.test.ts`,
`firestore-social.test.ts`, and `firestore-social.emulator.test.ts`) were
written before the F6 schema and adapter modules existed. The initial targeted
Vitest run failed for the expected missing modules:

```text
pnpm --dir apps/server exec vitest run tests/firebase/firestore-social-documents.test.ts tests/firebase/firestore-social.test.ts
FAIL tests/firebase/firestore-social-documents.test.ts
Error: Cannot find module '../../src/repositories/firebase/social-documents.js'
FAIL tests/firebase/firestore-social.test.ts
Error: Cannot find module '../../src/repositories/firebase/block-repository.js'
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
Line budget: OK (237 owned files at or below 500 lines)
$ node scripts/check-emoji.mjs
Emoji audit: OK (257 text files scanned)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files 32 passed (32)
Tests 228 passed (228)
Statements 91.89%; branches 86.06%; functions 93.91%; lines 91.84%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files 5 passed (5)
Tests 42 passed (42)
Script exited successfully (code 0)
```

The 42 emulator tests comprise 4 F1 rule tests, 8 F2 Auth tests, 16 F3 Firestore
tests, 9 F4 Realtime Database tests, and 5 F6 Firestore social tests on an
isolated `f6-tests` Firestore database:
- all unmodified `runSocialRepositoriesContractTests` cases (canonical pair
  uniqueness, conversation uniqueness, bidirectional `isBlocked`, `unblock`, and
  reports) against the real Firestore emulator;
- atomic `createFriendshipAndConversation` under concurrent calls, blocked-pair
  refusal (`PAIR_BLOCKED`), and full rollback when conversation read/write fails;
- atomic `blockAndRemoveFriendship` covering double block (preserving original
  `createdAt`), block after friendship, bidirectional `isBlocked`, and rollback
  of the block write when friendship read/write fails;
- end-to-end M4 HTTP `POST /api/v1/friends/blocks` and `POST /api/v1/reports`
  proving `friend.removed` still fires and reports persist cleanly.

Protected leader and client files remain untouched (`git diff --exit-code` = 0).
Default `createApp()` composition remains in-memory until Carliouz's handoff.
