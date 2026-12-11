# F2 on the merged M1/M2 base

Date: 2026-12-11. Initial base: `f00688b` (PRs 28 and 31 merged), then refreshed
to `42dc4b8` after the leader's context/schema refactor (PR 33).
Branch: `feat/firebase-f2`. The previous F2 branch was retained as
`backup/firebase-f2-before-refresh`. No PR merge, push, or deployment occurred.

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
Public API hosting is explicitly outside this work. Graphify remains unavailable.
