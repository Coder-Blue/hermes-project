# F2 on the merged M1/M2 base

Date: 2026-12-11. Initial base: `f00688b` (PRs 28 and 31 merged), then refreshed
to `42dc4b8` after the leader's context/schema refactor (PR 33).
Branch: `feat/firebase-f2`. The previous F2 branch was retained as
`backup/firebase-f2-before-refresh`. No merge or deployment occurred; the branch
was pushed for review.

The F2 implementation was restored from the previously reviewed work, then
adapted to the shared `appError` factory and `schemas/firebase-auth.schema.ts`.
Unit, contract, and Auth emulator tests were relocated to
`apps/server/tests` with updated imports, matching the layout now on main.
No tests or Vitest contract helpers are emitted in the production build.

The initial refresh exposed a typecheck/test regression: `AppError` is now a
type rather than a constructor. Existing F2 tests failed before the adapter
was updated to `appError`; no assertion or gate was weakened.

The verifier calls `verifyIdToken(token, true)` each time, maps only the public
authentication principal, rejects expired/revoked/disabled/deleted credentials,
and converts provider failures to safe 503 responses. The factory uses host ADC
or paired environment secrets and guards against unintended emulator mode.
This does not select the adapter in the app or change the existing routes.

```text
pnpm quality
Formatting, typecheck, file budget, and emoji audit passed; EXIT 0

pnpm --dir apps/server test:coverage
Test Files 15 passed (15)
Tests 142 passed (142)
Statements 96.56%; branches 93.79%; functions 96.59%; lines 96.5%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json; EXIT 0

pnpm --dir apps/server test:emulator
Test Files 2 passed (2)
Tests 12 passed (12)
Script exited successfully (code 0)
```

SDK: `firebase-admin` 14.6.0, installed only in the server. The shared verifier
contract runs against a unit fixture and the real Auth emulator. Emulator tests
assert exact SDK expiry/revocation codes and exercise accepted/rejected HTTP
session requests through injection. No production token or credential was used.

F2's remaining handoff is Carliouz's staging/composition switch. User/profile
persistence is prepared separately in F3 after the now-merged repository ports.
Public API hosting is explicitly outside this work. Graphify was unavailable
during the author run.

## 2026-12-11 review follow-up

The branch is based on `42dc4b8` and has no conflicts with current `main`. The
review found the F2 adapter aligned with the current `src/schemas` and
`apps/server/tests` layout. No production schema definition was added outside
`src/schemas`; the Auth emulator test keeps a local `SignUpSchema`. The adapter
introduces no class declaration.

```text
pnpm quality
Line budget: OK (170 owned files at or below 500 lines)
Emoji audit: OK (190 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  15 passed (15)
Tests       142 passed (142)

pnpm --dir apps/server test:coverage
Statements 96.56%; branches 93.79%; functions 96.59%; lines 96.5%

pnpm --dir apps/server build
EXIT 0; dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator
Test Files  2 passed (2)
Tests       12 passed (12)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet test apps/client/client.slnx --no-build
Passed: 119; Failed: 0; Skipped: 0; Total: 119
```

The review did not add adapter composition; that remains the F2 handoff.
Unverified-email and anonymous-token policy should be decided with the account
and profile slice before the verifier is wired as the production default.
