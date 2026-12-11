# F1 shared-branch integration evidence

Date: 2026-12-11. Owner: iamzyzy.

Later M1 review fixes are recorded in `docs/verification/pr-28-review.md`; the
"no diff" checks below describe this F1 integration point, not the final head.
The emulator CI was later split into `.github/workflows/firebase-emulator-tests.yml`;
see `docs/verification/pr-28-test-layout.md`.

## Scope and branch

The owner explicitly requested sharing the branch of the existing M1 PR,
`feat/issue-1-auth-age-gate`, rather than opening a separate F1 PR. They also
reserved all PR edits and push operations for themselves. No GitHub write,
commit, push, PR update, deployment, or production data operation was performed.

Fetched upstream read-only. The shared branch had been rebased by its author.
The old local M1 commit was retained as `codex/backup-auth-before-shared`, the
F1 working changes were retained in a stash, and the local shared branch was
rebased onto upstream `755688d`. F1 was applied without dropping its backup.
The original M1 code is preserved. Conflicts in docs and `.env.example` were
resolved against the newer base, preserving safe production defaults.

Upstream now includes the `vitest.yml` workflow. F1 extends that workflow with
Java 21, root dependencies, typecheck, build, and emulator tests instead of
adding the duplicate `server-tests.yml` workflow from the earlier local draft.

## Configuration boundary

The production example uses `FIREBASE_MODE=production`,
`FIREBASE_PROJECT_ID=hermes-project-209b6`, and the staging Database URL.
It has no developer-specific credential path. Emulator values are isolated in
`.env.emulator.example`. These are validated F1 settings, not Firebase adapters.
No Admin SDK was added. Auth/data wiring remains F2/F3. No public API hosting was
implemented; the owner explicitly deferred it as outside the current milestone.

## Test-first output

Before production/mode validation was implemented:

```text
pnpm --dir apps/server exec vitest run src/lib/firebase-env.test.ts
Test Files 1 failed (1)
Tests 16 failed | 18 passed (34)
Invalid modes, project ids, URLs, and conflicting emulator settings were accepted.
```

After implementation:

```text
pnpm --dir apps/server test:coverage
Test Files 9 passed (9)
Tests 80 passed (80)
Statements 97.41%; branches 93%; functions 98.41%; lines 97.35%
EXIT 0

pnpm typecheck
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
EXIT 0
```

Final integration checks:

```text
pnpm quality
All matched files use the correct format.
Line budget: OK (143 owned files at or below 500 lines)
Emoji audit: OK (162 text files scanned)
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files 1 passed (1)
Tests 4 passed (4)
Script exited successfully (code 0)

actionlint .github/workflows/vitest.yml
EXIT 0

git diff origin/feat/issue-1-auth-age-gate -- apps/server/src/app.ts apps/server/src/domain/user.ts apps/server/src/services/auth-service.ts
No diff.
```

The previous baseline and all M1 tests are included. The 34 Firebase environment
tests cover emulator and production configuration. Readiness to access live
Firebase is not claimed by these configuration tests.
