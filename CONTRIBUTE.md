# CONTRIBUTE.md

The canonical contribution guide is [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md).
This short file exists because the agent roles link to it.

## Setup

```bash
pnpm install
pnpm --dir apps/server install
dotnet restore apps/client/client.csproj
```

Lefthook installs through `pnpm install`. The hooks run the TypeScript lint and
format checks, the C# format check, the file budget, and the emoji audit before
commit. Pre-push runs `pnpm quality` and the C# build.

## Before opening a change

```bash
pnpm quality
pnpm --dir apps/server test
dotnet format apps/client/client.csproj --verify-no-changes
dotnet build apps/client/client.csproj -warnaserror
```

For a Spark, chat, media, block, or report change, also describe the privacy and
safety impact and the manual checks you ran.

## Change shape

- One coherent outcome per branch, pull request, and commit.
- Domain changes include pure tests. Route changes include `app.request()` tests.
- Client changes include the WinForms presenter or service test when one exists,
  plus a short manual check.
- Media and signaling changes include the failure path when a peer drops or a
  TURN allocation fails.
- Never edit `TARGET.md` to match a shortcut. Update the implementation or write
  an ADR.

## Review

A different agent or human reviews every change. The reviewer runs the gates in
`CI_CD_PIPELINE.md`, records command output, and checks the privacy impact. The
author never approves their own change.
