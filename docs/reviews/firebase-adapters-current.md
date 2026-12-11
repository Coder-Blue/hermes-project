# Independent review: current Firebase F2 and F3

Date: 2026-12-11. Reviewer: separate instance from the implementation author.
Merged leader base at review time: `origin/main` at `42dc4b8`.
F2 commit: `f8d5a1e` on `feat/firebase-f2`.
F3 reviewed as the local working diff on `feat/firebase-f3`, stacked on F2.
F2 later merged as `c246c60`; F3 was rebased onto that main before this PR. See
`docs/verification/firebase-persistence-f3.md` for the final review follow-up.

## Result

No blocking findings in the reviewed implementation or final F3 documentation.
Only this review record was authored by the reviewer. No source edits, index
changes, branch changes, commits, pushes, PR edits, merges, deployments, or
remote writes were performed by the reviewer.

The refreshed F2 uses the merged `appError` factory and shared Firebase schemas
with tests under `tests/`. Its revocation checks, safe identity projection,
credential guards, and caller-owned Admin app lifetime remain intact. The
combined suite independently passed the actual SDK Auth emulator checks.

F3 implements the leader's published user/profile ports without modifying them.
Its user transaction reads the current document, compares canonical parsed
birth dates, and returns the required immutable-date result before any write
when a verified date differs or is cleared. The actual emulator race test proves
only one competing first date succeeds. Shared contract tests also cover
same-date mutable updates and refusal to clear an existing date.

Batch reads validate all ids before I/O, deduplicate them, use one SDK `getAll`
call per collection, restore requested order, and skip missing documents.
Point reads and document transactions need no composite index; leaving the
existing index configuration unchanged is appropriate for these operations.

Storage uses snake_case fields in `users` and `profiles`. Private birth dates
stay in user records and are absent from profile storage and HTTP responses.
Identity comes from document keys, while forged embedded ids, birth dates, and
compatibility scores are excluded by explicit projection. Shared date/name
schemas and profile-body semantics reject the tested corrupt or unsafe values.
Provider errors and invalid stored records produce safe errors without raw
record contents or provider causes.

No abstraction or dependency-direction regression requires a broader refactor.
Validation stays at storage edges; domain and services remain provider-neutral.
No lint rule, existing contract, assertion, or coverage threshold was weakened.

## Independently run gates

```text
pnpm install --frozen-lockfile
Already up to date; ROOT_INSTALL_EXIT=0

pnpm --dir apps/server install --frozen-lockfile
Already up to date; SERVER_INSTALL_EXIT=0

pnpm quality
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (179 owned files at or below 500 lines)
Emoji audit: OK (199 text files scanned)
QUALITY_EXIT=0

pnpm --dir apps/server test:coverage
Test Files 17 passed (17); Tests 157 passed (157)
Statements 93.59%; branches 91.15%; functions 94.59%; lines 93.5%
COVERAGE_EXIT=0

pnpm --dir apps/server build
tsc -p tsconfig.json
BUILD_EXIT=0

pnpm --dir apps/server test:emulator
Test Files 3 passed (3); Tests 28 passed (28)
Script exited successfully (code 0)
EMULATOR_EXIT=0

git diff --exit-code origin/main -- apps/client apps/server/src/app.ts apps/server/src/dev.ts apps/server/src/index.ts apps/server/src/context apps/server/src/domain apps/server/src/routes apps/server/src/services apps/server/src/middleware apps/server/src/lib apps/server/src/repositories/user-repository.ts apps/server/src/repositories/profile-repository.ts apps/server/src/schemas/profile.schema.ts
LEADER_SOURCE_DIFF_EXIT=0

git diff --exit-code 42cb403 HEAD -- apps/client
CLIENT_DIFF_EXIT=0

git diff --check
git diff --cached --check
Both EXIT 0
```

All emulator processes launched by the review shut down successfully. Java 21
was selected through process-local `JAVA_HOME` and `PATH`. The total comprises
four F1 rule tests, eight F2 Auth tests, and sixteen F3 tests, including both
unmodified shared repository contract suites. F3 resets only its isolated
named emulator database `f3-tests`, leaving the default F1 rule fixtures alone.
Its normal SDK gRPC transport requires no production credential.

The protected leader application/domain/service/port/client sources match the
merged base. C# evidence is explicitly reused because the client tree still
matches `42cb403`: the earlier independent restore/format/build passed with
zero warnings/errors, and all 119 tests passed. This review does not claim a
new client run. No workflow definition changed in the adapter slices.

## Remaining handoff and limits

`docs/FIREBASE-PERSISTENCE.md` and
`docs/verification/firebase-persistence-f3.md` correctly describe the local
adapter results and pending composition switch. The M1/M2 HTTP injection test
proves persistence across app instances and birth-date response privacy; it
does not mean default startup already selects Firebase adapters.

Carliouz still owns automatic Auth/persistence selection, lifecycle composition,
and the staging integration run. F4 requires M3 queue/presence ports and
contracts that are not present. No matching, public API hosting, real database
operation, production token verification, remote merge, or GitHub mutation is
claimed. Local emulator tests do not establish full F9 or production readiness.

Graphify remains unavailable and no graph cache exists. Re-indexing is not
reported as a passed gate. The author's test-first record and the repaired
test-only transport fixture are documented in the F3 verification file.
