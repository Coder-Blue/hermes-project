# PR 28 review fixes: M1 auth age gate and F1 baseline

Date: 2026-12-11
Branch: `feat/issue-1-auth-age-gate`
Base: `main`
Head reviewed: `ca1ba74`
Scope: M1 auth boundary and age gate, plus the F1 Firebase baseline shared on
the same branch at the owner's request.

This record covers the independent review fixes committed after the original
`755688d` M1 commit and the `724b088` F1 commit. It is evidence, not a merge
approval; the approving reviewer must be a different agent or human from the
author of these fixes. The later test move and emulator workflow split are
recorded in `docs/verification/pr-28-test-layout.md`; the counts below describe
the review head, not the final layout.

## Findings fixed

| ID   | Severity | Finding                                                                 | Fix                                                                 |
| ---- | -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| R-01 | major    | `user-repository.contract.ts` compiled into `dist` and imported a dev dependency. | Excluded `src/**/*.contract.ts` from the production tsconfig.      |
| R-02 | major    | Birth date immutability was a read-then-write race; two different dates could both succeed. | `UserRepository.save` returns `BIRTH_DATE_IMMUTABLE`; added a forced-interleave request test. |
| R-03 | major    | The Firestore adapter had no explicit atomic-immutability requirement.   | Added the requirement to the F3 handoff and the shared contract suite. |
| R-04 | minor    | The auth middleware accepted a verifier principal with a blank uid.      | Reject a blank uid with `UNAUTHORIZED`; covered by a test.          |
| R-05 | minor    | Display names accepted control, bidi-override, and lone-surrogate characters. | Reject those code points in `DisplayNameSchema`; table-tested.      |
| R-06 | minor    | No route test for `GET /session` on an already verified user.           | Added a test for `needsAgeVerification: false` and no birth date leak. |
| R-07 | minor    | The emulator example disabled dev auth, so the M1 routes could not be exercised locally. | Enabled it for the emulator only; validation rejects it with production Firebase or `NODE_ENV=production`. |
| R-08 | minor    | Docs drifted from the branch: stale tree, unchecked M1 tasks, stale workflow name, no P-21 closure note. | Updated `CODEBASE.md`, `PROBLEMS.md`, `PROBLEMS-TASKS.md`, `docs/DEVELOPMENT.md`, `docs/FIREBASE.md`, and `docs/VERIFICATION.md`. |
| R-09 | minor    | The PR body closed an unrelated merged issue and the title did not follow the commit convention. | PR title/body updated separately from the commits.                  |

## Red phase

The new tests failed before the implementation:

```text
Test Files  2 failed | 7 passed (9)
Tests       3 failed | 81 passed (84)
FAIL accepts only one of two concurrent different birthDates
  expected [ 200, 200 ] to deeply equal [ 200, 409 ]
FAIL rejects unsafe display name
  expected 200 to be 400
FAIL rejects a verifier result without a usable uid
  expected 200 to be 401
```

## Final local gates

Environment: Node.js `v24.21.0`, pnpm `12.28.0`, Vitest `5.1.2`, and a portable
Temurin `21.0.13.1` JDK for the Firebase emulators.

```text
pnpm install --frozen-lockfile
Lockfile is up to date; Done in 78ms; EXIT 0

pnpm --dir apps/server install --frozen-lockfile
Lockfile is up to date; Done in 65ms; EXIT 0

pnpm quality
oxlint: 0 warnings and 0 errors
oxfmt: All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (145 owned files at or below 500 lines)
Emoji audit: OK (164 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  10 passed (10)
Tests       94 passed (94)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  10 passed (10)
Tests       94 passed (94)
Statements 97.78%; branches 94.28%; functions 98.52%; lines 97.74%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

Get-ChildItem apps/server/dist -Recurse -Filter *.test.js
(no output)
Get-ChildItem apps/server/dist -Recurse -Filter *.contract.js
(no output)
apps/server/dist/repositories: user-repository.js, user-repository.js.map

pnpm --dir apps/server test:emulator
Firebase emulators: auth, firestore, database; project demo-hermes
Test Files  1 passed (1)
Tests       4 passed (4)
Script exited successfully (code 0)
EXIT 0

git diff --exit-code main...HEAD -- apps/client
CLIENT_DIFF_EMPTY

git diff --check
EXIT 0

dotnet format apps/client/client.csproj --verify-no-changes --no-restore
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
Build succeeded. 0 Warning(s). 0 Error(s).

dotnet test apps/client/client.slnx --no-build
Passed: 119; Failed: 0; Skipped: 0; Total: 119
```

The emulator command used `JAVA_HOME` and `PATH` pointing at the portable
Temurin 21 JDK. Emulator processes stopped after the run. Debug logs are
ignored by Git and were not committed.

## Privacy and safety review

- No birth date is returned by `GET /session` or `POST /verify-age`; the route
  and domain tests assert the serialized body does not contain the value.
- The new repository conflict reason is internal; the API returns
  `DATE_OF_BIRTH_IMMUTABLE` with a Vietnamese message and a stable code.
- No validator or repository detail, token, body, or birth date is logged.
  App errors log request id, code, and status; unknown errors log name, message,
  and stack, never headers or bodies.
- No Firebase credential, service account, SDP, ICE candidate, or media data
  was added.
- F1 rules remain deny-all for direct client reads and writes; F9 owns scoped
  read grants. The smoke fixture uses only an anonymous emulator identity and
  `fixture: true` markers.

## Handoff and residual risks

- F3 must implement `UserRepository.save` with a Firestore transaction that
  returns `BIRTH_DATE_IMMUTABLE` instead of overwriting a verified date, then
  pass `runUserRepositoryContractTests` against the emulator.
- M1 returns `needsAgeVerification`; future feature routes must refuse an
  unverified user before matchmaking, chat, or rooms.
- Suspected-minor handling remains a release blocker outside M1.
- Rate limits, body limits, and security headers remain M9.
- F1 is a local foundation, not F9 rule coverage or production persistence.
- A fresh reviewer must approve the combined branch; this record is not a
  self-approval.
