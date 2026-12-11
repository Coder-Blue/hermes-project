# F3 verification on the merged server base

Date: 2026-12-11. Branch: `feat/firebase-f3`, rebased onto current `main`.
Merged leader base: `c246c60` (PRs 28, 31, 33, and 34).
F2 is merged; F3 adds storage only.

## Test-first evidence

The repository tests and emulator contract/invariant suite were written first.
The initial targeted unit run failed because the required adapter did not exist:

```text
pnpm --dir apps/server exec vitest run tests/firebase/firestore-repositories.test.ts
Cannot find module '../../src/repositories/firebase/user-repository.js'
EXIT 1
```

After the leader extracted shared schemas, two semantic boundary tests were
added before the corresponding change. They initially failed because unsafe
stored avatar/tag/display-name values were accepted:

```text
pnpm --dir apps/server exec vitest run tests/firebase/firestore-documents.test.ts -t shares
Tests 2 failed | 4 skipped (6)
AssertionError: expected [Function] to throw an error
EXIT 1
```

The storage schemas now live in `src/schemas`, reuse the shared date/name
schemas and domain rules, and profile mapping also checks the shared profile
body schema. No existing schema, domain rule, or assertion was weakened.

An initial emulator run explicitly used REST and failed ADC discovery. The
test client was changed to the SDK's default gRPC transport. The same contracts
and privacy/concurrency assertions then passed without production credentials.

## Final author gates

```text
pnpm quality
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (179 owned files at or below 500 lines)
Emoji audit: OK (199 text files scanned)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files 17 passed (17)
Tests 157 passed (157)
Statements 93.59%; branches 91.15%; functions 94.59%; lines 93.5%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files 3 passed (3)
Tests 28 passed (28)
Script exited successfully (code 0)
```

The emulator total includes 4 F1 rule tests, 8 F2 Auth tests, and 16 F3 tests.
F3 runs all 7 shared user and 4 shared profile contract cases. Extra cases prove
private snake_case storage, one winning first birth date under concurrent saves,
one SDK batch per collection with stable order, corrupt-record rejection, and
M1/M2 persistence through separate app instances without birth-date disclosure.
It uses only demo project `demo-hermes`, named test database `f3-tests`, and
loopback services. Default rule tests remain on the default database.

Protected source comparisons returned exit 0:

```text
git diff --exit-code origin/main -- apps/server/src/app.ts apps/server/src/dev.ts apps/server/src/index.ts apps/server/src/context apps/server/src/domain apps/server/src/routes apps/server/src/services apps/server/src/middleware apps/server/src/lib apps/client
git diff --exit-code 42cb403 HEAD -- apps/client
```

No leader-owned application/domain logic or client code changed. No composite
index was added because these adapters do only point/batch document reads and
document transactions. No rules, live credentials, deployment, public API, PR
body, or issue state was changed. Graphify remains unavailable locally.

The current default app composition is still in-memory. Successful injection
tests do not claim an automatic runtime switch or production smoke run. Exact
remaining composition work is listed in `docs/FIREBASE-PERSISTENCE.md`.

## 2026-12-11 review follow-up

The branch was rebased with `git rebase --onto origin/main f8d5a1e` so only the
F3 commit remains on top of current `main` at `c246c60`; the old F2 commit is
already merged and is not replayed. The only conflict was a stale
`CODEBASE.md` paragraph, resolved to the current F2/F3 composition wording.
The PR is now conflict-free.

The review found no new blocking defects in the F3 adapters. The current gates
were rerun after the rebase:

```text
pnpm quality
Line budget: OK (182 owned files at or below 500 lines)
Emoji audit: OK (202 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  17 passed (17)
Tests       157 passed (157)

pnpm --dir apps/server test:coverage
Statements 93.59%; branches 91.15%; functions 94.59%; lines 93.5%

pnpm --dir apps/server build
EXIT 0; dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator
Test Files  3 passed (3)
Tests       28 passed (28)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet test apps/client/client.slnx --no-build
Passed: 119; Failed: 0; Skipped: 0; Total: 119
```

Static checks: no test/contract file lives under `apps/server/src`, no
production Valibot schema lives outside `src/schemas`, and no class declaration
was added.

F3 is adapter-complete, not composition-complete. Default Auth/Firestore
composition remains Carliouz's switch; F3's profile save writes a complete
document, so concurrent profile patches still need a service-level transaction
or field mask. That gate is recorded as an unchecked item in `PROBLEMS-TASKS.md`
and must block `PERSISTENCE=firestore`. The user `save` also replaces the full
record; future suspension/moderation writes must preserve `is_suspended` or use
field-scoped writes in the same transaction. F3 does not change M3 matching or
F9 rules.
