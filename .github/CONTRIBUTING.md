# Contributing to Hermes

Thanks for helping build Hermes. This repository keeps a narrow surface: a
Windows client, a Hono server, a consent-first product contract, and a
documented agent workflow. Read this guide before opening a change.

## Code of Conduct

Participation is covered by the [Code of Conduct](./CODE_OF_CONDUCT.md). Report
unacceptable behavior to the maintainer through GitHub.

## Questions, bugs, and features

- Search the issue tracker before opening a new issue.
- Use the bug report form for a reproducible defect. Include the client build,
  server version, steps, expected result, actual result, and logs with secrets
  removed.
- Use the feature request form for a product proposal. Large features should be
  discussed in an issue before implementation.
- Security reports follow [SECURITY.md](../SECURITY.md) and must not be public
  issues.

## Environment

Requirements:

- Windows 10 or Windows 11;
- .NET 10 SDK;
- Node.js 24 and pnpm 12;
- Git.

```bash
pnpm install
pnpm --dir apps/server install
dotnet restore apps/client/client.csproj
```

`pnpm install` also installs the Lefthook hooks. The server keeps its own
lockfile because it deploys independently from repository tooling.

## Quality gates

Every change must pass the gates that apply to it locally and in CI.

| Command                                 | What it proves                          |
| --------------------------------------- | --------------------------------------- |
| `pnpm lint`                             | oxlint and anti-slop rules pass         |
| `pnpm format:check`                     | oxfmt reports no diff                   |
| `pnpm typecheck`                        | the server TypeScript program compiles  |
| `pnpm check:lines`                      | no owned file exceeds 500 lines         |
| `pnpm check:emoji`                      | no emoji in source, UI, docs, or config |
| `pnpm --dir apps/server test`           | server request and domain tests pass    |
| `dotnet format ... --verify-no-changes` | C# formatting is clean                  |
| `dotnet build ... -warnaserror`         | the client compiles with no warnings    |

Run the static suite with `pnpm quality`.

CI currently runs two lint workflows:

- `.github/workflows/ts-lint.yml`, environment `TypeScript Lint`;
- `.github/workflows/csharp-lint.yml`, environment `C# Lint`.

Both publish status in the repository Deployments section. Test and packaging
workflows are added when the first real feature slice lands.

## Git hooks

`pnpm install` runs `lefthook install` through the `prepare` script. The
checked-in `lefthook.yml` runs the fast gates on every commit:

- oxlint and oxfmt check on staged server files;
- `dotnet format` check on staged C# files;
- the file budget and emoji audit.

Pre-push runs `pnpm quality` and the C# build. Run a hook manually with
`pnpm exec lefthook run pre-commit`. Use `LEFTHOOK=0` or
`git commit --no-verify` only for an emergency, and state why in the pull
request. CI still runs the lint workflows.

## Change shape

- One coherent outcome per branch, pull request, and commit.
- Server domain changes include pure tests. Route changes include
  `app.request()` tests.
- Client changes include a presenter or service test when one exists, plus a
  manual check.
- Spark, chat, media, block, or report changes describe the privacy and safety
  impact.
- Media or signaling changes include the failure path when a peer drops or a
  TURN allocation fails.
- Never edit `TARGET.md` to match a shortcut. Change the implementation or write
  an ADR.

## Layer rules

Dependency direction is one-way:

```text
routes -> services -> domain
services -> repositories
realtime -> services -> domain
```

`apps/server/src/domain` is pure: no Hono context, database client, Redis,
WebSocket object, `Date.now`, or `Math.random`. Pass a clock and an injected
random source. The client keeps network and WinForms types out of its domain
models.

## User-facing copy

Every user-facing string is Vietnamese. Code, identifiers, comments, tests,
docs, and commits are English. Put copy where it is rendered. Do not add a
translation layer until there is a second language.

Do not add emoji. Use text or an icon asset.

## Commit messages

Commits follow [COMMIT_CONVENTION.md](./COMMIT_CONVENTION.md):

```text
feat(spark): require both users to reveal before media starts
fix(chat): keep delivery state after a reconnect
docs(agents): route WinForms work through the desktop skill
```

Keep formatting changes separate from behavior changes.

## Pull requests

1. Branch from `main` as `feat/issue-<id>-<slug>` or
   `fix/issue-<id>-<slug>`.
2. Keep the pull request focused on one issue.
3. Fill the pull request template, including the gates you ran and the evidence.
4. The lint workflows must pass.
5. A different agent or human reviews the change. The author never approves
   their own work.
6. Address review findings in new commits; do not force-push away the review
   history unless the reviewer asks.

## Documentation

Update the affected document in the same change:

- `AGENTS.md`: rules for every agent runtime.
- `AGENT_DIRECTORY.md`: roles and skill routing.
- `CODEBASE.md`: implemented architecture and boundaries.
- `CODING_CONVENTION.md`: language and style rules.
- `TARGET.md`: product brief and acceptance criteria.
- `SKILL.md`: installed skills and provenance.
- `docs/DEVELOPMENT.md`: local workflow and troubleshooting.
- `docs/VERIFICATION.md`: evidence that should outlive one pull request.
- `CHANGELOG.md`: notable user-visible or repository-level changes.
