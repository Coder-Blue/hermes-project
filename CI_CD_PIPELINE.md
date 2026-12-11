# CI_CD_PIPELINE.md

## Current automation

The repository runs four workflows: two lint gates, the Vitest server test
gate, and the Firebase emulator gate.

| Workflow                                  | Runner           | Environment             | Commands                                                                                   |
| ----------------------------------------- | ---------------- | ----------------------- | ------------------------------------------------------------------------------------------ |
| `.github/workflows/ts-lint.yml`           | `ubuntu-latest`  | `TypeScript Lint`       | `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm check:lines`, `pnpm check:emoji` |
| `.github/workflows/csharp-lint.yml`       | `windows-latest` | `C# Lint`               | `dotnet format --verify-no-changes`, `dotnet build -warnaserror`                           |
| `.github/workflows/vitest.yml`            | `ubuntu-latest`  | `Vitest Server Tests`   | `pnpm --dir apps/server test:coverage`, `pnpm typecheck`, `pnpm --dir apps/server build`   |
| `.github/workflows/firebase-emulator-tests.yml` | `ubuntu-latest` | `Firebase Emulator Tests` | `pnpm --dir apps/server test:emulator`                                                  |

All workflows run on every pull request, including stacked pull requests, every
push to `main`, and manual dispatch. The `environment` block makes their status
visible in the repository Deployments section as well as the Actions tab. The
Vitest workflow also uploads `coverage-summary.json` as a build artifact.

The Firebase emulator workflow runs the Auth, Firestore, and Database emulators
against `demo-hermes`, without Firebase credentials or deployment. Keeping it
separate means the unit and request suite does not pay the emulator startup cost.
Packaging workflows are added when a release target is chosen.

## Local gates

### TypeScript and repository

```bash
pnpm install
pnpm --dir apps/server install
pnpm quality
pnpm --dir apps/server test
```

`pnpm quality` runs:

1. `pnpm lint` - oxlint with the vendored anti-slop rules at error level.
2. `pnpm format:check` - oxfmt finds no diff.
3. `pnpm typecheck` - the server TypeScript program has no errors.
4. `pnpm check:lines` - no owned file exceeds 500 lines.
5. `pnpm check:emoji` - no emoji in source, docs, or config.

### C#

```powershell
dotnet restore apps/client/client.csproj
dotnet format apps/client/client.csproj --verify-no-changes --no-restore
dotnet build apps/client/client.csproj --no-restore -warnaserror
```

### Hooks

`pnpm install` runs `lefthook install`. The checked-in `lefthook.yml` runs:

- `pre-commit`: oxlint and oxfmt on staged server files, `dotnet format` on
  staged C# files, the file budget, and the emoji audit.
- `pre-push`: `pnpm quality` and the C# build.

A hook bypass is not evidence. CI still runs the lint workflows.

## Evidence

Every pull request includes the command output or a link to the workflow run for
the gates that apply. A claim without evidence is not accepted.

Use this block in the pull request:

```text
pnpm quality
EXIT 0

pnpm --dir apps/server test
Test Files  5 passed (5)
Tests       27 passed (27)

dotnet format ... --verify-no-changes
EXIT 0

dotnet build ... -warnaserror
Build succeeded. 0 Warning(s). 0 Error(s).
```

For a Spark, chat, media, block, or report change, also record:

- the manual two-user scenario;
- the refusal path (expired, blocked, unauthorized, duplicate);
- the network-drop behavior;
- the privacy impact and what was not logged or stored.

## Review

The reviewer must be a different agent instance from the author. The reviewer:

1. verifies the diff against `TARGET.md` and `CODEBASE.md`;
2. runs every local gate that applies;
3. checks that consent, block, report, and age-gate behavior did not regress;
4. checks that no secret, token, SDP, ICE candidate, or message body is logged;
5. records the commands and output in the pull request.

## Deployment

No deployment target is configured yet. When one is chosen, record it in
`docs/adr/0001-initial-stack.md` and add a separate deployment workflow. Do not
mix deployment with lint workflows.
