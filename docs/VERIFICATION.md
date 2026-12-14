# Verification Record
Integration: `docs/verification/server-firestore-composition.md`, `docs/verification/client-server-integration.md`, `docs/verification/server-observability.md`; release: `client-build.yml`, `server-image.yml`; patch v1.0.1: `docs/verification/v1.0.1-patch.md`. The PR 26 working records `PROBLEMS.md` and `PROBLEMS-TASKS.md` were completed and removed on 2026-12-13; historical files below may mention them. Staging smoke: BLOCKED on VPS hosting plus a staging Firebase ID token; the local dev smoke passed 14/14 (see `docs/verification/server-observability.md`).

Latest F10: `docs/verification/pr-53-f10.md` and `docs/verification/firebase-staging-f10.md`; F9: `docs/verification/pr-52-f9.md` and `docs/verification/firebase-rules-f9.md`; M9: `docs/verification/pr-50-m9.md` and `docs/verification/pr-m9-hardening.md`; F8: `docs/verification/pr-49-f8.md` and `docs/verification/firebase-sessions-f8.md`; server cleanup: `docs/verification/server-cleanup.md`; M8: `docs/verification/pr-48-m8.md`; M7: `docs/verification/pr-47-m7.md`; M6: `docs/verification/pr-45-m6.md`; F7: `docs/verification/firebase-chat-f7.md`; M5: `docs/verification/pr-43-m5.md`; F6: `docs/verification/firebase-social-f6.md`; F5: `docs/verification/firebase-spark-f5.md`; M4: `docs/verification/pr-39-m4.md`; F4: `docs/verification/firebase-queue-f4.md`; F3: `docs/verification/firebase-persistence-f3.md`; F2 Auth: `docs/verification/firebase-auth-current.md`; M3: `docs/verification/pr-36-m3.md`; context/schema: `docs/verification/context-schemas-refactor.md`; M2: `docs/verification/pr-31-profile.md`.
F1 integration evidence: `docs/verification/firebase-shared-branch.md`; the 2026-12-10 F1 record below predates integration onto the shared M1 branch.

## 2026-12-10: F1 Firebase local foundation

Branch: `codex/firebase-f1`, based on M0 (`42cb403`). M1 exists on a separate
branch and is not merged into this base. No F2/F3 adapter or client code changed.

Environment: Node.js `v24.22.3`, pnpm `11.25.0`, Firebase CLI `15.37.0`, and a
local Temurin Java 21 runtime. Java 8 was initially on PATH; the checks set
`JAVA_HOME` and prepend Java 21's `bin` directory for the emulator process.

Test-first evidence: `pnpm --dir apps/server test -- src/lib/firebase-env.test.ts`
failed before implementation: 14 failures because invalid Firebase environment
values were accepted. After validation was implemented, all 17 new cases passed.

```text
pnpm install --frozen-lockfile
Done in 13.8s using pnpm v11.25.0
pnpm --dir apps/server install --frozen-lockfile
Done in 3.9s using pnpm v11.25.0

pnpm quality
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (132 owned files at or below 500 lines)
Emoji audit: OK (150 text files scanned)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  6 passed (6)
Tests       43 passed (43)
Statements 97.1%; branches 90.47%; functions 97.22%; lines 97.03%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0

pnpm --dir apps/server test:emulator
Test Files  1 passed (1)
Tests       4 passed (4)
Script exited successfully (code 0)
Emulators: auth, firestore, database; project: demo-hermes

pnpm firebase:emulators
All emulators ready! It is now safe to connect your app.
Authentication 127.0.0.1:9099; Firestore 127.0.0.1:8080; Database 127.0.0.1:9000
Emulator UI http://127.0.0.1:4000/

Hono CLI request /health src/index.ts (emulator environment, no credentials)
status: 200; body: { "status": "ok", "service": "hermes-server" }
```

The four emulator tests exercise authenticated and unauthenticated reads/writes
against deny-all baseline rules. They seed only test fixture markers through
emulator admin access; no real user data or credentials are committed. They do
not establish F9 completion or production adapter readiness.

Staging checks initially failed because the CLI was not authenticated. After
the owner authorized login, these read-only commands passed (EXIT 0):

```text
pnpm exec firebase projects:list --json --non-interactive
hermes-project-209b6: ACTIVE
pnpm exec firebase firestore:databases:list --project hermes-project-209b6 --json --non-interactive
(default): FIRESTORE_NATIVE, STANDARD, asia-southeast1
pnpm exec firebase database:instances:list --project hermes-project-209b6 --json --non-interactive
hermes-project-209b6-default-rtdb: ACTIVE, asia-southeast1
```

No deployment, data read, data write, or remote configuration was performed.
Credentials remain in the Firebase CLI's local account store, outside Git.

At the owner's request, the existing `.github/workflows/vitest.yml` then ran the
server and emulator checks on every push and pull request. The emulator checks
were later split into `.github/workflows/firebase-emulator-tests.yml`; see
`docs/verification/pr-28-test-layout.md`. Context7 GitHub Actions docs and
official checkout v7, setup-node v7, setup-java v6, and pnpm action v6 docs were
checked. `actionlint` v1.7.12 initially failed for the workflow draft and passed
after it was updated (EXIT 0). No GitHub-hosted run has been triggered for that
draft.

Both test suites use `.test.ts` filenames. The renamed emulator suite initially
failed under the regular test runner because no emulators were configured; the
unit config now excludes it and the emulator config explicitly includes it.
After this change, `pnpm quality` and server coverage passed again (43 tests).
Independent review and client gate output are in `docs/FIREBASE-REVIEW.md`.

`graphify update .` could not run because the Graphify CLI is not installed in
this environment. No graph cache existed before the change.

Date: 2026-12-09

This record lists commands that were actually run in this repository and the
results observed. A later change must rerun the relevant commands and update
this file when the result matters beyond one pull request.

## Environment

| Check            | Command                     | Result                                |
| ---------------- | --------------------------- | ------------------------------------- |
| Node.js          | `node --version`            | `v24.21.0`                            |
| pnpm             | `pnpm --version`            | `12.28.0`                             |
| .NET SDK         | `dotnet --version`          | `11.0.101`                            |
| client target    | `apps/client/client.csproj` | `net10.0-windows`                     |

## TypeScript and repository gates

```text
pnpm install --frozen-lockfile
EXIT 0

pnpm --dir apps/server install --frozen-lockfile
EXIT 0

pnpm quality
EXIT 0
```

Observed sub-results:

```text
$ oxlint apps/server/src apps/server/*.ts
EXIT 0

$ oxfmt --check "apps/server/**/*.{ts,json}" "*.{json,md}" "scripts/**/*.mjs"
All matched files use the correct format.

$ tsc -p tsconfig.json --noEmit
EXIT 0

Line budget: OK (38 owned files at or below 500 lines)
Emoji audit: OK (55 text files scanned)
```

## Server tests and build (historical scaffold, before PR 26)

```text
pnpm --dir apps/server test
Test Files  1 passed (1)
Tests       2 passed (2)

pnpm --dir apps/server build
EXIT 0
```

The tests cover `GET /health` and the welcome route through `app.request()`.

## PR 26 review baseline (2026-12-10)

The reviewed pull request was reduced to a Hono 5 baseline. Firebase adapters
and feature routes were removed; the tasks are recorded in `PROBLEMS.md` and
`PROBLEMS-TASKS.md`.

```text
pnpm install --frozen-lockfile
EXIT 0

pnpm --dir apps/server install --frozen-lockfile
EXIT 0

pnpm quality
oxlint: EXIT 0
oxfmt: All matched files use the correct format.
typecheck: EXIT 0
Line budget: OK (125 owned files at or below 500 lines)
Emoji audit: OK (143 text files scanned)

pnpm --dir apps/server test
Test Files  5 passed (5)
Tests       27 passed (27)

pnpm --dir apps/server test:coverage
Statements  : 96.96% (128/132)
Branches    : 88.52% (54/61)
Functions   : 97.22% (35/36)
Lines       : 96.87% (124/128)

pnpm --dir apps/server build
EXIT 0

dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
Build succeeded. 0 Warning(s), 0 Error(s)

dotnet test apps/client/client.slnx
Passed! - Failed: 0, Passed: 119, Skipped: 0, Total: 119
```

Manual HTTP checks against `node apps/server/dist/dev.js` with
`NODE_ENV=development`, `ALLOW_DEV_AUTH=true`, and `PORT=3100`:

```text
GET /health                        200 {"status":"ok","service":"hermes-server"}
GET /api/v1/status                 200 {"version":"v1","status":"ok"}
GET /api/v1/auth/session (dev)     200 {"user":{"id":"alice",...}}
GET /api/v1/auth/session (none)    401 UNAUTHORIZED
GET /nope                          404 NOT_FOUND
GET /api/v1/does-not-exist         401 UNAUTHORIZED
```

Every response echoed `X-Request-Id`; the not-found body included the same id.

## C# gates

```text
dotnet format apps/client/client.csproj --verify-no-changes --no-restore
EXIT 0

dotnet build apps/client/client.csproj --no-restore -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

## Client UI slice (PR 17)

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 90, Skipped: 0, Total: 90

pnpm quality
Line budget: OK (91 owned files at or below 500 lines)
Emoji audit: OK (109 text files scanned)
EXIT 0
```

The client tests cover split layout at minimum, 1366, 1920, and 2560 widths,
Vietnamese copy, keyboard-accessible tabs, password toggles, the 18+ age gate,
the three-to-five-person room cap, date mode color and copy, empty states,
pure validation helpers, the icon navbar, and the chat three-column layout,
conversation switching, search, send, and info sidebar.

## Chat interactions slice (PR 19)

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 90, Skipped: 0, Total: 90

pnpm quality
Line budget: OK (90 owned files at or below 500 lines)
Emoji audit: OK (108 text files scanned)
EXIT 0
```

The chat tests cover the compact three-column layout, group and direct settings,
in-chat search filtering, reply, reaction, recall, pin, voice notes, profile
actions, and the themed dialogs.

## Friends view slice (PR 20)

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 114, Skipped: 0, Total: 114

pnpm quality
Line budget: OK (96 owned files at or below 500 lines)
Emoji audit: OK (114 text files scanned)
EXIT 0
```

The friends tests cover the two-column layout, search, sort, filter,
alphabetical grouping, friend removal, request acceptance and recall, and the
shared themed confirmation dialog.

## Chat layout and icon polish

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 115, Skipped: 0, Total: 115

pnpm quality
Line budget: OK (97 owned files at or below 500 lines)
Emoji audit: OK (115 text files scanned)
EXIT 0
```

The composer now centers the message input on the same axis as the attach,
voice, emoji, and send buttons. Icon buttons carry rounded hit surfaces, the
reply and voice banners reserve their own DPI-scaled space, and the message
feed scrolls to a full row boundary instead of clipping a bubble under the
pinned-message bar.

## Friends UI polish

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 116, Skipped: 0, Total: 116

pnpm quality
Line budget: OK (99 owned files at or below 500 lines)
Emoji audit: OK (117 text files scanned)
EXIT 0
```

The friends view now scales its SVG icons with the DPI-aware layout, centers the
sidebar and toolbar search text on their icons, adds a gap between the sidebar
search and add-friend button, and keeps navigation labels close to their icons.
Navigation rows and the shared-height toolbar are aligned, and the rounded
`RoundedSelect` control replaces the square sort and filter combo boxes. Search,
sort, and filter surfaces share the same corner radius and muted surface as the
rest of the app.

## Chat composer sizing

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 116, Skipped: 0, Total: 116

pnpm quality
Line budget: OK (99 owned files at or below 500 lines)
Emoji audit: OK (117 text files scanned)
EXIT 0
```

The composer input is hosted in a rounded 64px surface that matches the
attach, voice, emoji, and send buttons. The text field is centered inside that
surface with an 11pt font, so the input no longer looks smaller than the icon
buttons.

## Brand fonts, logo, and modal backdrop

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 119, Skipped: 0, Total: 119

pnpm quality
Line budget: OK (103 owned files at or below 500 lines)
Emoji audit: OK (121 text files scanned)
EXIT 0
```

Be Vietnam Pro is embedded from `Assets/Font` and loaded through
`AppTypeface`, including the application default font. The transparent
`hermes.svg` supplies the in-app mark, and `hermes-multi.ico` supplies the window
and executable icon with 16, 24, 32, 48, 64, 128, and 256 px frames. Info and
confirm dialogs center on the owning form and render over a dimmed, blurred
backdrop captured from the app window.

## UI polish follow-up

```text
dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.slnx -warnaserror
Build succeeded.
    0 Warning(s)
    0 Error(s)

dotnet test apps/client/client.slnx --no-build
Passed!  - Failed: 0, Passed: 119, Skipped: 0, Total: 119

pnpm quality
Line budget: OK (103 owned files at or below 500 lines)
Emoji audit: OK (121 text files scanned)
EXIT 0
```

The chat composer keeps a custom placeholder visible while focused and empty,
the sidebar and filter search text is baseline-aligned with their icons, the
chat info column has room for the wider Be Vietnam Pro labels, the brand mark
is vertically centered with the Hermes wordmark, and the info dialog now uses a
taller layout with rounded corners that survives DPI scaling.

The chat search now uses the same rounded surface, leading icon, and centered
placeholder as the friends view. Rooms and register dropdowns use the shared
`RoundedSelect` pill, and all three main views are double-buffered. Tab
switching no longer reapplies every view theme or rebuilds chat and friend
lists; those renders stay tied to their own data changes.

## Configuration validation

Every JSON file below parses:

```text
.opencode/opencode.json
.agents/mcp_config.json
.codex/hooks.json
skills-lock.json
.oxlintrc.json
.oxfmtrc.json
```

Every GitHub YAML file below parses with `js-yaml`:

```text
.github/ISSUE_TEMPLATE/bug_report.yml
.github/ISSUE_TEMPLATE/config.yml
.github/ISSUE_TEMPLATE/feature_request.yml
.github/workflows/csharp-lint.yml
.github/workflows/ts-lint.yml
.github/workflows/vitest.yml
.github/dependabot.yml
```

## Graphify

```text
graphify update .
[graphify watch] Rebuilt: 439 nodes, 419 edges, 47 communities
[graphify watch] graph.json, graph.html and GRAPH_REPORT.md updated in graphify-out
```

`graphify-out/` is generated locally and ignored by Git. The integration files
are committed: the OpenCode plugin and skill, the Codex hook and skill, the
Antigravity rules and workflow, and the hosted MCP config.

## CI

The workflows are:

- `.github/workflows/ts-lint.yml`, environment `TypeScript Lint`
- `.github/workflows/csharp-lint.yml`, environment `C# Lint`
- `.github/workflows/vitest.yml`, environment `Vitest Server Tests`
- `.github/workflows/firebase-emulator-tests.yml`, environment `Firebase Emulator Tests`
- `.github/workflows/client-build.yml`, environment `Client Release`
- `.github/workflows/server-image.yml`, environment `Server Image`

All publish status in the repository Deployments section. The Vitest workflow
also uploads the coverage summary artifact. The release workflows run on `v*`
tags.

## Manual checks

When the first product slice lands, record:

- two-user Spark flow at desktop and narrow Windows sizes;
- date mode match using only opt-in profile fields, then a skip;
- group room with three, four, and five participants, then a rejected sixth;
- camera and microphone start with the call, and both can be toggled;
- side text chat during the call;
- leave, block, and report during a Spark;
- reconnect after a short network drop;
- mutual and one-sided connect decisions;
- friend chat and call-back;
- the exact server logs, with no token, SDP, ICE candidate, or message body.
