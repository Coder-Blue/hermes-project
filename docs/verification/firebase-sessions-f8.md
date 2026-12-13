# F8 verification on the merged M8 server base

Date: 2026-12-12. Branch: `feat/firebase-f8`.
Base: `origin/main` at `bb94a99` (M6, M7, M8 merged).

## Final gates

```text
pnpm quality
$ oxlint apps/server/src apps/server/tests apps/server/*.ts
Found 0 warnings and 0 errors. (221 files)
$ oxfmt --check "apps/server/**/*.{ts,json}" "*.json" "scripts/**/*.mjs"
All matched files use the correct format. (235 files)
$ tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
$ node scripts/check-lines.mjs
Line budget: OK (358 owned files at or below 500 lines)
$ node scripts/check-emoji.mjs
Emoji audit: OK (378 text files scanned)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  69 passed (69)
Tests       479 passed (479)
Statements 92.03%; branches 85.78%; functions 95.2%; lines 92.01%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files  12 passed (12)
Tests       81 passed (81)
Script exited successfully (code 0)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0
```

The 81 emulator tests cover F1-F7 plus F8 Firestore room cap/eviction races,
Firestore single-active-call enforcement, session block transactions, and
end-to-end M6/M8 HTTP routes (`/api/v1/rooms`, `/api/v1/calls`,
`/api/v1/friends/blocks`, `/api/v1/rooms/:id/sfu-token`).
LiveKit-Hono integration is verified in `tests/realtime/livekit.test.ts` (29
tests) and `tests/realtime/livekit-hono.test.ts`.

## Review head re-run

After the independent review fixes (best-effort LiveKit revocation, public type
barrel exports), the same gates pass at 69 test files / 481 unit tests and 12
emulator files / 81 tests. See `docs/verification/pr-49-f8.md`.
