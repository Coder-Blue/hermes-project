# F6 verification on the merged M4 server base

Date: 2026-12-12. Branch: `feat/firebase-f6`.
Merged base: `origin/main` at `b5f13fc` (PRs 28, 31, 33, 34, 35, 36, 38, 39, and 40).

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

## Independent review

Date: 2026-12-12. Reviewer session separate from the author.

The branch was based on `369dd7e` and was rebased onto `b5f13fc` after F5 merged.
The rebase conflicted only in the doc index entries of `CODEBASE.md`,
`PROBLEMS.md`, and `docs/VERIFICATION.md`; both F5 and F6 entries were kept.
`CODEBASE.md` and `PROBLEMS-TASKS.md` were compressed back under the 500-line
budget. No feature code conflicted.

Reviewed invariants:

- `createFriendshipAndConversation` reads both block directions, the friendship,
  the conversation, and the lock in one transaction; a blocked pair returns
  `PAIR_BLOCKED` with no writes, and friendship plus conversation plus lock commit
  together.
- `blockAndRemoveFriendship` reads the block and friendship in one transaction,
  creates the block idempotently, preserves the original `created_at` on a double
  block, and sets `removed_at` on an active friendship in the same commit.
- The standalone ports run their mutations in transactions, and `isBlocked`
  checks both directions in one `getAll` batch.
- Canonical pair ordering and prefixed document ids prevent duplicate pairs and
  reserved `__.*__` keys.
- Corrupt records and provider faults become `503` without raw payloads.

Residual handoffs:

- The M4 `SocialService` still calls the standalone block and friendship ports;
  composition must switch it to `createFirestoreSocialTransactions` to get the
  cross-collection atomicity the adapter now provides.
- A block that races an in-flight decision or match remains outside this slice.
- Firestore rules and indexes for the new collections remain F9.
- Default composition and staging remain F10.

## Independent gate output

```text
pnpm quality
oxlint: clean
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (248 owned files at or below 500 lines)
Emoji audit: OK (268 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  32 passed (32)
Tests       245 passed (245)

pnpm --dir apps/server test:coverage
Statements 92.17% (1720/1866); Branches 85.57% (967/1130)
Functions 94.33% (400/424); Lines 92.12% (1697/1842)

pnpm --dir apps/server build
EXIT 0; dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator (Temurin 21.0.13.1, project demo-hermes)
Test Files  5 passed (5)
Tests       49 passed (49)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
0 Warning(s), 0 Error(s)

dotnet test apps/client/client.slnx
Passed: 119; Failed: 0; Skipped: 0
```

The emulator total now includes the merged F5 suite, so it is 49 tests rather
than the 42 measured on the pre-F5 base. CI status for the reviewed head is
recorded in the pull request review comment.
