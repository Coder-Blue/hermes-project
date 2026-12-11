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
