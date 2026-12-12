# F7 verification

Date: 2026-12-12. Owner: iamzyzy. Branch: `feat/firebase-f7`.
Base: `380e681` (`origin/main`, M5 PR 43).

## Synchronization check

`git fetch origin` confirmed M5 is merged and provides the message port and
shared contract. F6 was already merged in PR 41; it was not reimplemented.
The original `D:\hermes-project` checkout was on `feat/firebase-f6` with an
unfinished merge of `380e681` and twelve unmerged paths. It was not clean or
fully synchronized. Its merge state and files were preserved.

An isolated `feat/firebase-f7` worktree was created from `origin/main` under
the user's Codex worktrees directory and attached to this chat. No pull,
merge completion, abort, reset, remote push, PR edit, or deployment was done.

## Test-first record

Before implementation, both new unit files and both new emulator files failed
their targeted Vitest runs because `message-repository.js` or
`message-documents.js` did not exist. Each run exited 1 before emulator I/O.

The first complete unit run passed 310 tests but failed the branch coverage
gate at 84.07%, below the unchanged 85% threshold. Additional adapter request
and transaction tests raised coverage above the gate. No threshold was lowered
and the unchanged shared message contract was not weakened.

A regression test for calling a repository method independently then failed:

```text
pnpm --dir apps/server exec vitest run tests/firebase/firestore-message-repository.test.ts -t independently
TypeError: Cannot read properties of undefined (reading 'findByIds')
Tests 1 failed | 5 skipped
EXIT 1
```

The adapter now closes over its batch-read helper and does not rely on `this`.

## Author gates

```text
pnpm install --frozen-lockfile
Done; EXIT 0

pnpm --dir apps/server install --frozen-lockfile
Done; EXIT 0

pnpm quality
All matched files use the correct format.
Typecheck passed for source and tests.
Line budget: OK (282 owned files at or below 500 lines)
Emoji audit: OK (302 text files scanned)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files 45 passed (45)
Tests 316 passed (316)
Statements 93.43%; branches 86.97%; functions 95.95%; lines 93.38%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
```

The static-gate file counts above precede the final documentation files.
The repository's pnpm wrapper selected `11.25.0`; lockfiles were unchanged.

The separate tester agent wrote and ran the F7 emulator tests:

```text
pnpm --dir apps/server test:emulator
Test Files 8 passed (8)
Tests 61 passed (61)
Duration 21.47s
Script exited successfully (code 0)
```

The twelve F7 emulator cases comprise all three unchanged shared message
contract cases, seven persistence/cursor/transaction cases, and two injected
M5 HTTP cases. Java 21 was selected process-locally. Only demo project
`demo-hermes` and loopback services were used. F7 resets only named databases
`f7-tests` and `f7-chat-tests`. All emulators stopped successfully.

## Scope and limits

Protected source comparison returned exit 0:

```text
git diff --exit-code origin/main -- apps/server/src/app.ts apps/server/src/context apps/server/src/domain apps/server/src/routes apps/server/src/services apps/server/src/middleware apps/server/src/lib apps/client
PROTECTED_SOURCE_EXIT=0
```

No existing server contracts, F6 adapter, rules, or client code changed.
Tests cover concurrent SDK transactions for competing creates and
receipts, equal-timestamp pagination after deleting a cursor document and
adding a newer message, atomic parent activity, private error responses,
and HTTP access refusals. No manual two-user media session or real network
disconnect was tested; unit provider failures cover safe infrastructure errors.

The composite index is declared and checked against the query. Emulator
success does not establish a deployed or production-enforced index. No live
Firebase data, production credentials, or hosting was used. Default application
composition and the P-30 batch block-check contract remain Carliouz's handoff;
see `docs/FIREBASE-CHAT.md`. F8 awaits M6/M8 contracts.

Graphify has no local graph cache and its CLI is unavailable; graph refresh
is not claimed as a passed gate.
