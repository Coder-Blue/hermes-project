# PR 31 review: M2 profile and Date mode settings

Date: 2026-12-11
Branch: `feat/issue-2-profile`
Base: `main` at `dd4c440` (PR 28 squash merge)
Head reviewed: `baef299` (M2 code; documentation follow-up after)
Author: Carliouz
Review follow-up: independent review session

## Rebase and conflict resolution

The original PR branch carried the old M1 and F1 commits plus the M2 profile
commit. Those M1/F1 changes are already on `main` through the PR 28 squash
merge. The branch was replayed onto `main` with:

```text
git rebase --onto origin/main 861b508
```

Only the profile commit is now on top of `main`, so the PR no longer duplicates
M1/F1. The profile tests were moved from `apps/server/src` to the current
`apps/server/tests` layout. The dedicated Firebase emulator workflow and the
Vitest workflow split from PR 28 are preserved; the profile slice does not
reintroduce emulator tests into Vitest.

## Layout

```text
apps/server/tests/domain/profile.test.ts
apps/server/tests/repositories/profile-repository.test.ts
apps/server/tests/repositories/profile-repository.contract.ts
apps/server/tests/routes/profile.test.ts
```

No `*.test.ts`, `*.contract.ts`, or test-support file remains under
`apps/server/src`.

## Behavior reviewed

- `GET /api/v1/profile` requires authentication and a completed 18+ age gate.
- The first read persists the default profile, so repeated reads keep the same
  `createdAt` and `updatedAt`; a later PATCH updates `updatedAt`.
- `PATCH /api/v1/profile` uses strict Valibot objects and rejects unknown
  fields, invalid genders, invalid smoking values, malformed URLs, and invalid
  tag arrays.
- `dateMode.preferences.ageRange` is validated as a pair: integer, 18 to 100,
  and `min <= max`. `null` clears the range.
- Date mode accepts only explicit opt-in fields: interests, gender, languages,
  age range, and smoking. It never infers a trait and never returns a
  compatibility score.
- Suspended accounts are refused on GET and PATCH; an unverified account gets
  `AGE_VERIFICATION_REQUIRED`.
- The in-memory profile adapter clones nested arrays and age ranges so callers
  cannot mutate stored state. The reusable contract suite covers save, find,
  batch find, and isolation.

## Local evidence

```text
pnpm quality
oxlint: 0 warnings and 0 errors
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (155 owned files at or below 500 lines)
Emoji audit: OK (175 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  13 passed (13)
Tests       113 passed (113)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  13 passed (13)
Tests       113 passed (113)
Statements 96.19%; branches 92.88%; functions 96.25%; lines 96.13%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator
Firebase emulators: auth, firestore, database; project demo-hermes
Test Files  1 passed (1)
Tests       4 passed (4)
EXIT 0

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet format apps/client/client.csproj --verify-no-changes --no-restore
EXIT 0
dotnet build apps/client/client.csproj -warnaserror
Build succeeded. 0 Warning(s). 0 Error(s).
dotnet test apps/client/client.slnx --no-build
Passed: 119; Failed: 0; Skipped: 0; Total: 119
```

## Privacy and safety

- The profile is scoped to the authenticated user id; no client-supplied user id
  is trusted.
- Date mode stores only explicit profile fields and explicit preferences. No
  compatibility score, inferred trait, or rejection reason is returned.
- No birth date, token, body, or media value is added to logs or responses.
- The profile repository is in-memory only; F3 owns Firestore persistence and
  must run the same contract suite against the emulator.
- No recording, media, or client code changed.

## Handoff

- F3 must implement `ProfileRepository` against Firestore, run the profile
  contract suite, and use a transaction for read-modify-write profile updates.
- M3 owns Date mode matching, the queue, and the no-fallback rule (P-04, P-05).
- M9 still owns rate limits, body limits, content-type policy, and secure
  headers.
- Final approval must come from a different agent or human.
