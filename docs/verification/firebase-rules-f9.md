# F9 verification on the merged M9 server base

Date: 2026-12-13. Branch: `feat/firebase-f9`.
Base: `origin/main` at `2d672ae` (F8, M9 merged).

## Test-first evidence

`apps/server/tests/firebase/security-rules.emulator.test.ts` was written before
updating `firestore.rules` and `database.rules.json`. The initial targeted run
against the F1 deny-all rules failed as expected on owner-scoped reads:

```text
pnpm exec firebase emulators:exec --project demo-hermes --only auth,firestore,database "pnpm --dir apps/server exec vitest run --config vitest.emulator.config.ts tests/firebase/security-rules.emulator.test.ts"
FAIL tests/firebase/security-rules.emulator.test.ts > F9 security rules > scopes Firestore reads to authenticated owners and active participants only
AssertionError: GET users/g3WHwrIbYzQAy3GJXwedPmIOYvMH: expected 403 to be 200
FAIL tests/firebase/security-rules.emulator.test.ts > F9 security rules > restricts Realtime Database presence reads to owner and denies all queue and client writes
AssertionError: RTDB GET presence/g3WHwrIbYzQAy3GJXwedPmIOYvMH: expected 401 to be 200
Test Files 1 failed (1), Tests 2 failed | 1 passed (3)
EXIT 1
```

## Final author gates

```text
pnpm quality
$ oxlint apps/server/src apps/server/tests apps/server/*.ts
Found 0 warnings and 0 errors. (231 files)
$ oxfmt --check "apps/server/**/*.{ts,json}" "*.json" "scripts/**/*.mjs"
All matched files use the correct format. (245 files)
$ tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
$ node scripts/check-lines.mjs
Line budget: OK (373 owned files at or below 500 lines)
$ node scripts/check-emoji.mjs
Emoji audit: OK (393 text files scanned)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  74 passed (74)
Tests       500 passed (500)
Statements 92.27%; branches 85.71%; functions 95.31%; lines 92.25%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files  13 passed (13)
Tests       84 passed (84)
Script exited successfully (code 0)
```

The 84 emulator tests cover F1-F8 plus F9 security rules
(`firebase.emulator.test.ts` and `security-rules.emulator.test.ts`):
- all direct Firestore client writes denied (`403`) across 17 collection/subcollection/fallback paths;
- owner/participant-scoped Firestore reads (`200` for owners and active participants, `403` for outsiders, partners on `spark_decisions`, `blocked_id` on `blocks`, `reported_user_id` on `reports`, and left/evicted room participants);
- Realtime Database `presence/$uid` owner-only read (`200` owner, `401` outsider/unauthenticated), `queue` completely denied (`401`), and all client writes denied (`401`).

## Review head

The independent review added the departed-seat read case: an active
participant could read a left seat and its `leave_reason`. The rule now
requires the target seat to be active too. Re-run: 13 emulator files / 84
tests, including the new assertion. See `docs/verification/pr-52-f9.md`.
