# Independent review: Firebase F1

## 2026-12-11 review fixes

The M1 source changed after the review below to close the findings recorded in
`docs/verification/pr-28-review.md`. This record still covers the F1 diff at
`755688d`; it is not an approval of the later M1 fixes. A fresh reviewer must
approve the combined branch. The emulator CI was later split into
`.github/workflows/firebase-emulator-tests.yml`; see
`docs/verification/pr-28-test-layout.md`.

## 2026-12-11 follow-up: current shared branch

Reviewed the local F1 diff against `origin/feat/issue-1-auth-age-gate` at
`755688d`. The working branch is `feat/issue-1-auth-age-gate`, shared with M1
at the owner's explicit request. No blocking findings. This reviewer changed
only this review record and performed no commit, push, PR edit, or remote write.

The existing `vitest.yml` is extended rather than duplicated. The former
`server-tests.yml` draft is absent. Existing coverage upload, environment, and
workflow identity are retained. The workflow runs on every push and PR, with
Java 21, both lockfile caches, typecheck, build, coverage, and emulator tests.

The production example and separate emulator example accurately describe
configuration only. Valibot checks the selected mode, project, Database URL,
and conflicting emulator/development-auth settings. No Admin SDK or Firebase
adapter was added. The existing M1 app, domain, services, routes, repositories,
and Windows client match upstream byte-for-byte according to the Git checks
below. There are no changes to the age-gate or privacy behavior in those files.

Independently rerun on 2026-12-11:

```text
pnpm install --frozen-lockfile
Already up to date; ROOT_INSTALL_EXIT=0
pnpm --dir apps/server install --frozen-lockfile
Already up to date; SERVER_INSTALL_EXIT=0

pnpm quality
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (143 owned files at or below 500 lines)
Emoji audit: OK (162 text files scanned)
QUALITY_EXIT=0

pnpm --dir apps/server test:coverage
Test Files 9 passed (9); Tests 80 passed (80)
Statements 97.41%; branches 93%; functions 98.41%; lines 97.35%
COVERAGE_EXIT=0

pnpm --dir apps/server build
tsc -p tsconfig.json; BUILD_EXIT=0

pnpm --dir apps/server test:emulator
Test Files 1 passed (1); Tests 4 passed (4)
Script exited successfully (code 0); EMULATOR_EXIT=0
All emulator processes started by this review stopped.

actionlint .github/workflows/vitest.yml
ACTIONLINT_EXIT=0

git diff --exit-code origin/feat/issue-1-auth-age-gate -- apps/server/src/app.ts apps/server/src/domain apps/server/src/services apps/server/src/routes apps/server/src/repositories apps/client
M1_SOURCE_DIFF_EXIT=0

git diff --exit-code 42cb403 origin/feat/issue-1-auth-age-gate -- apps/client
CLIENT_SOURCE_SINCE_PRIOR_REVIEW_EXIT=0

git diff --check
git diff --cached --check
Both EXIT 0
```

C# evidence below is reused explicitly: the client tree is identical to the
tree tested on 2026-12-10. Those independent checks passed restore, formatting,
build with zero warnings/errors, and all 119 tests. No new UI or Designer work
was introduced. Graphify remains unavailable; no graph cache exists.

F2/F3 Auth/data wiring and M2 profile contracts remain pending. Hosting/public
API work is deferred by the owner. This review does not claim live Firebase
authentication, production persistence, staging deployment, or a GitHub-hosted
run of the uncommitted workflow. Current integration evidence is in
`docs/verification/firebase-shared-branch.md`.

## 2026-12-10 initial review (historical)

Date: 2026-12-10. Reviewer: separate agent instance from the author.
Reviewed: working diff on `codex/firebase-f1`, based on M0 `42cb403`.

## Result and scope

No blocking findings in the reviewed change. No merge or deployment performed.

The change supplies local Firebase tools, emulator configuration, deny-all
baseline rules, environment validation, fixtures, and documentation. The owner
also explicitly requested automatic checks on push and pull request; the new
server test workflow implements that request. It does not implement M1/M2,
Firebase adapters, client behavior, or feature-specific F9 permissions.

Reviewed against `TARGET.md`, `AGENTS.md`, `CODING_CONVENTION.md`, and
`CI_CD_PIPELINE.md`. The strict maintainability and dependency audits found no
structural regression requiring a broader refactor. No lint rules, coverage
thresholds, or assertions were weakened.

## Independently run commands

```text
pnpm install --frozen-lockfile
Already up to date
ROOT_INSTALL_EXIT=0

pnpm --dir apps/server install --frozen-lockfile
Already up to date
SERVER_INSTALL_EXIT=0

pnpm quality
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (133 owned files at or below 500 lines)
Emoji audit: OK (152 text files scanned)
FINAL_QUALITY_EXIT=0

pnpm --dir apps/server test:coverage
Test Files  6 passed (6)
Tests       43 passed (43)
Statements 97.1%; branches 90.47%; functions 97.22%; lines 97.03%
FINAL_COVERAGE_EXIT=0

pnpm --dir apps/server build
tsc -p tsconfig.json
BUILD_EXIT=0

pnpm --dir apps/server test:emulator
Test Files  1 passed (1)
Tests       4 passed (4)
Script exited successfully (code 0)
EMULATOR_EXIT=0

dotnet restore apps/client/client.csproj
RESTORE_EXIT=0

dotnet format apps/client/client.csproj --verify-no-changes --no-restore
FORMAT_EXIT=0

dotnet build apps/client/client.csproj --no-restore -warnaserror
Build succeeded. 0 Warning(s). 0 Error(s).
CLIENT_BUILD_EXIT=0

dotnet test apps/client/client.slnx
Passed: 119; Failed: 0; Skipped: 0; Total: 119
CLIENT_TEST_EXIT=0

actionlint .github/workflows/server-tests.yml
ACTIONLINT_EXIT=0

git diff --check
EXIT 0
```

Emulator checks used the local Temurin Java 21 runtime, with `JAVA_HOME` and
`PATH` set for that process. The independent emulator run preceded the filename
rename. After the rename, the author reran the explicit emulator suite: four
tests passed, exit 0. The reviewer checked the renamed suite and both configs,
then independently reran quality and coverage against the final configuration.

The final workflow uses Node.js 24, pnpm, and Java 21; caches both lockfiles;
runs typecheck, coverage, build, and emulator tests; has read-only repository
permissions; and requires no Firebase secret. The reviewer verified that the
referenced checkout v7, pnpm action v6, setup-node v7, and setup-java v6 tags
exist using `git ls-remote`. No GitHub-hosted run has occurred yet.

## Privacy and handoff limits

Rules deny direct reads and writes, even for authenticated clients. Fixtures
use local `demo-hermes` endpoints, anonymous test identity, and marker data.
No production credentials, private birth dates, messages, media, or feature
decision state were added. Tokens remain test-local; the production server's
logging behavior was not changed. No client source changed, so UI and Designer
round-trip checks were not needed for this diff.

The author's authenticated read-only project checks are recorded in
`docs/VERIFICATION.md`; this review did not access staging data or deploy rules.
F2/F3 remain gated on the other contributor's merged ports and contract suites.
The deny-all baseline is not full F9 coverage or production readiness.

Graphify is unavailable and no graph cache existed; re-indexing remains a local
tooling limitation, not a passed check.
