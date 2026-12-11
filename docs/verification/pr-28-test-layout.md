# PR 28 test layout and emulator workflow split

Date: 2026-12-11
Branch: `feat/issue-1-auth-age-gate`
Base: `main`
Head reviewed: `00f4ab4`

This record covers the follow-up review request to move server tests out of
`apps/server/src` into a dedicated `apps/server/tests` tree and to run the
Firebase emulator suite in its own workflow instead of the Vitest workflow.

## Layout

```text
apps/server/tests/
  app/           app.test.ts
  domain/        user.test.ts
  firebase/      firebase.emulator.test.ts
  lib/           env.test.ts, firebase-env.test.ts
  middleware/    auth.test.ts, error.test.ts, validate.test.ts
  repositories/  user-repository.test.ts, user-repository.contract.ts
  routes/        auth.test.ts
  services/      auth-service.test.ts
  support/       helpers.ts
```

`vitest.config.ts` discovers `tests/**/*.test.ts` and excludes the emulator
suite. `vitest.emulator.config.ts` discovers only
`tests/firebase/firebase.emulator.test.ts`. `tsconfig.test.json` includes the
tests tree; the production `tsconfig.json` includes only `src`, so no test or
contract file reaches `dist`. The root `lint` and `lint:fix` scripts include
`apps/server/tests` so the moved tests stay under the anti-slop gate.

## CI split

- `.github/workflows/vitest.yml` keeps the push-to-main, pull-request, and
  manual-dispatch triggers. It runs coverage, typecheck, and build, and no
  longer installs Java or starts emulators.
- `.github/workflows/firebase-emulator-tests.yml` runs the Auth, Firestore, and
  Database emulators with Java 21 and `pnpm --dir apps/server test:emulator` on
  pull requests, pushes to main, and manual dispatch.

## Local evidence

```text
Get-ChildItem apps/server/src -Recurse -File
  (no *.test.ts, no *.contract.ts, no test-support files)

Get-ChildItem apps/server/tests -Recurse -File
  app/app.test.ts
  domain/user.test.ts
  firebase/firebase.emulator.test.ts
  lib/env.test.ts
  lib/firebase-env.test.ts
  middleware/auth.test.ts
  middleware/error.test.ts
  middleware/validate.test.ts
  repositories/user-repository.contract.ts
  repositories/user-repository.test.ts
  routes/auth.test.ts
  services/auth-service.test.ts
  support/helpers.ts

pnpm quality
oxlint: 0 warnings and 0 errors
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (146 owned files at or below 500 lines)
Emoji audit: OK (166 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  10 passed (10)
Tests       94 passed (94)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  10 passed (10)
Tests       94 passed (94)
Statements 97.41%; branches 94.25%; functions 98.27%; lines 97.35%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator
Firebase emulators: auth, firestore, database; project demo-hermes
Test Files  1 passed (1)
Tests       4 passed (4)
Script exited successfully (code 0)
EXIT 0

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

git diff --check
EXIT 0
```

The client is unchanged; its format, build, and 119 tests passed on the prior
head. No behavior changed in this reorganisation: the same 94 unit/request
tests and 4 emulator tests pass after the move.

## Privacy and safety

This change moves test files and splits CI. It adds no production route, data
collection, log line, credential, or media path. The emulator suite still uses
the local `demo-hermes` project and the same deny-all baseline rules.

## Review

The layout and workflow split need an independent review before merge. A
different agent or human must approve the combined branch.
