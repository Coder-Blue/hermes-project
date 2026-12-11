# F5 verification on the merged M4 server base

Date: 2026-12-12. Branch: `feat/firebase-f5`.
Merged base: `origin/main` at `369dd7e` (PRs 28, 31, 33, 34, 35, 36, 38, and 39).

## Test-first evidence

Unit and emulator tests (`firestore-spark-documents.test.ts`,
`firestore-spark.test.ts`, and `firestore-spark.emulator.test.ts`) were written
before the F5 schema and adapter modules existed. The initial targeted Vitest
run failed for the expected missing modules:

```text
pnpm --dir apps/server exec vitest run tests/firebase/firestore-spark-documents.test.ts tests/firebase/firestore-spark.test.ts
FAIL tests/firebase/firestore-spark-documents.test.ts
Error: Cannot find module '../../src/repositories/firebase/spark-documents.js'
FAIL tests/firebase/firestore-spark.test.ts
Error: Cannot find module '../../src/repositories/firebase/decision-repository.js'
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
Test Files 32 passed (32)
Tests 231 passed (231)
Statements 93.14%; branches 87.51%; functions 95.7%; lines 93.11%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files 5 passed (5)
Tests 44 passed (44)
Script exited successfully (code 0)
```

The 44 emulator tests comprise 4 F1 rule tests, 8 F2 Auth tests, 16 F3 Firestore
tests, 9 F4 Realtime Database tests, and 7 F5 Firestore Spark/decision tests on
an isolated `f5-tests` Firestore database and `demo-hermes-f5-tests` Realtime
Database namespace:
- all unmodified `runSparkRepositoryContractTests` and
  `runDecisionRepositoryContractTests` cases against the Firestore emulator;
- `decision_deadline_at` persistence verification (`null` while live or
  cancelled, `ended_at + decisionWindowSeconds * 1000` when ended) and cleanup
  of `spark_active_users/<uid>` lock documents;
- a concurrent match-creation race (`s-race-1` vs `s-race-2` sharing a
  participant) proving at most one live Spark commits (`SPARK_ALREADY_ACTIVE`);
- a concurrent conflicting decision race on the same `(spark, user)` pair
  proving one deterministic document is stored and the conflicting write fails;
- an end-to-end M4 HTTP concurrency test (`POST /api/v1/spark/queue`,
  `POST /api/v1/spark/sessions/:id/end`, two simultaneous
  `POST /api/v1/spark/sessions/:id/decision` accepts across two app instances,
  idempotent retry, and conflicting duplicate rejection with
  `409 DECISION_ALREADY_SUBMITTED`) proving mutual `accept` creates one
  friendship and one conversation without exposing partner decisions.

Protected leader and client files remain untouched (`git diff --exit-code` = 0).
Default `createApp()` composition remains in-memory until Carliouz's handoff.

## Independent review

Date: 2026-12-12. Reviewer session separate from the author.

The branch is one commit on top of current `main` (`369dd7e`), so no rebase was
needed. The adapter follows the current structure: physical schemas live in
`src/schemas`, mapping and validation in `src/repositories/firebase`, tests in
`tests/firebase`, and no route, service, domain, app-composition, or client file
changed.

Reviewed invariants:

- `create` reads the target session and both active-user pointers inside one
  transaction, rejects a duplicate id, and rejects a second live Spark for either
  participant. The emulator race produces exactly one winner.
- `save` keeps terminal sessions terminal, refuses participant mutation, clears
  the matching active-user pointers when a session ends, and writes
  `decision_deadline_at` only for `ended`.
- `endActiveBetweenUsers` ends only a live session between the pair and clears
  the pointers in the same transaction.
- `saveOnce` writes one deterministic document per `(spark, user)`: an identical
  retry returns the stored record, and a conflicting decision is rejected
  without overwriting.
- Corrupt records and provider errors become `503` without raw payloads; invalid
  ids, windows, and write records fail before I/O with `400`.

Finding fixed during review: the default decision window was defined twice, in
`lib/env.ts` and `spark-documents.ts`. It now has one source in
`domain/decision.ts`; `lib/env.ts` re-exports it for existing callers, and the
adapter and its tests import the domain constant. No behavior changed.

Residual handoffs:

- Composition must pass the configured `env.decisionWindowSeconds` into
  `createFirestoreSparkRepository`; otherwise the stored deadline can drift from
  the service window even though decisions are still enforced by the service.
- A block that races match creation or a decision remains an F6 transaction
  concern.
- Firestore rules and indexes for the new collections remain F9.
- Default composition and staging remain F10.

## Independent gate output

```text
pnpm quality
oxlint: clean
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (236 owned files at or below 500 lines)
Emoji audit: OK (256 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  32 passed (32)
Tests       231 passed (231)

pnpm --dir apps/server test:coverage
Statements 93.14% (1454/1561); Branches 87.51% (876/1001)
Functions 95.7% (334/349); Lines 93.1% (1432/1538)

pnpm --dir apps/server build
EXIT 0; dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator (Temurin 21.0.13.1, project demo-hermes)
Test Files  5 passed (5)
Tests       44 passed (44)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
0 Warning(s), 0 Error(s)

dotnet test apps/client/client.slnx
Passed: 119; Failed: 0; Skipped: 0
```

CI status for the reviewed head is recorded in the pull request review comment.
