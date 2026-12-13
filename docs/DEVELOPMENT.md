# Development

## Prerequisites

| Tool     | Version  | Why                                |
| -------- | -------- | ---------------------------------- |
| Node.js  | 24       | Hono server and repository tooling |
| pnpm     | 12       | Dependency management and scripts  |
| .NET SDK | 10       | WinForms client                    |
| Windows  | 10 or 11 | WinForms and WebView2              |
| Git      | current  | version control and Lefthook       |

Optional:

| Tool                        | Why                                      |
| --------------------------- | ---------------------------------------- |
| `uv`                        | install the Graphify CLI                 |
| Graphify CLI                | local knowledge graph in `graphify-out/` |
| Visual Studio 2026 or Rider | WinForms designer and debugging          |

## First run

```bash
pnpm install
pnpm --dir apps/server install
dotnet restore apps/client/client.csproj
```

`pnpm install` installs the root lint and hook tooling and runs
`lefthook install`. The server keeps its own dependency graph and lockfile
because it is deployed independently from the repository tooling.

Start the server:

```bash
pnpm --dir apps/server dev
```

The server listens on `http://localhost:3000`. Verify it:

```bash
curl http://localhost:3000/health
```

Run the Windows client in a second terminal:

```powershell
dotnet run --project apps/client/client.csproj
```

The client defaults to `http://localhost:3000` and dev authentication. Create
`apps/server/.env` from `.env.emulator.example` or set `NODE_ENV=development`
and `ALLOW_DEV_AUTH=true` for local tokens. To use Firebase auth, set
`HERMES_AUTH_MODE=firebase` and `HERMES_FIREBASE_API_KEY` for the client. See
[docs/INTEGRATION.md](INTEGRATION.md) for the full contract.

## Daily commands

| Task             | Command                                                       |
| ---------------- | ------------------------------------------------------------- |
| Lint TypeScript  | `pnpm lint`                                                   |
| Autofix spacing  | `pnpm lint:fix`                                               |
| Format           | `pnpm format`                                                 |
| Check formatting | `pnpm format:check`                                           |
| Typecheck server | `pnpm typecheck`                                              |
| Server tests     | `pnpm --dir apps/server test`                                 |
| Emulator tests   | `pnpm --dir apps/server test:emulator`                        |
| Server build     | `pnpm --dir apps/server build`                                |
| Full static gate | `pnpm quality`                                                |
| C# format        | `dotnet format apps/client/client.csproj`                     |
| C# format check  | `dotnet format apps/client/client.csproj --verify-no-changes` |
| C# tests         | `dotnet test apps/client/client.slnx`                         |
| C# build         | `dotnet build apps/client/client.csproj -warnaserror`         |

Server tests live in `apps/server/tests` and mirror the source layers. The
Firebase emulator suite is `apps/server/tests/firebase` and runs in its own
workflow.

## Git hooks

Lefthook is configured in `lefthook.yml`.

Pre-commit runs in parallel:

- oxlint on staged server TypeScript and JSON;
- oxfmt check on staged server TypeScript and JSON;
- `dotnet format --verify-no-changes` when C# is staged;
- the 500-line file budget;
- the emoji audit.

Pre-push runs `pnpm quality` and the C# build.

Install or reinstall the hooks:

```bash
pnpm exec lefthook install
```

Run a hook manually:

```bash
pnpm exec lefthook run pre-commit
```

Use `LEFTHOOK=0` or `git commit --no-verify` only for an emergency, and say why
in the pull request. CI still runs the lint workflows.

## Anti-slop and formatting

The vendored plugin lives at `tools/oxlint/anti-slop`. It is registered in
`.oxlintrc.json` and pinned through `skills-lock.json` and
`tools/oxlint/anti-slop/UPSTREAM.md`.

When lint reports a spacing finding:

```bash
pnpm lint:fix
pnpm format
pnpm lint
```

Do not suppress a rule or weaken its severity. If a cast is genuinely safe, add
a `SAFETY:` comment that states the checked invariant.

To update the vendored plugin, use the `install-anti-slop` skill and follow
`tools/oxlint/anti-slop/UPSTREAM.md`. Keep the plugin update in its own change.

## Graphify

Install the CLI once:

```bash
uv tool install graphifyy
```

If `graphify` is not found afterwards:

```bash
uv tool update-shell
```

Build or refresh the graph from the repository root:

```bash
graphify update .
```

From an agent session:

- OpenCode: `/graphify .`
- Codex: `$graphify .`
- Antigravity: use the Graphify workflow in `.agents/workflows/graphify.md`.

Query before browsing:

```bash
graphify query "how does a Spark become a friendship"
graphify path "submitDecision" "createFriendship"
graphify explain "Spark session state"
```

The local integration is already wired:

- OpenCode plugin: `.opencode/plugins/graphify.js`
- OpenCode skill: `.opencode/skills/graphify`
- Codex hook: `.codex/hooks.json`
- Codex skill: `.codex/skills/graphify`
- Antigravity rules: `.agents/rules/graphify.md`
- Antigravity workflow: `.agents/workflows/graphify.md`
- Antigravity hosted MCP config: `.agents/mcp_config.json`

The hosted MCP server is optional. If you use it, authenticate in the client
and do not also configure the local MCP server in the same runtime.

## Skills

Skills are installed in `.agents/skills` and shared by OpenCode, Codex, and
Antigravity.

```bash
npx skills list
npx skills update
```

Add a skill on a dedicated branch:

```bash
npx skills add https://github.com/OWNER/REPO --skill NAME \
  -a opencode codex antigravity --copy
```

Review the skill's `SKILL.md` and scripts before committing. Update `SKILL.md`
and `AGENT_DIRECTORY.md` if the routing changes.

## Environment variables

The server reads `PORT`, `NODE_ENV`, `ALLOW_DEV_AUTH`, `FIREBASE_MODE`,
`FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_URL`, and the emulator host variables.
The rest of the planned configuration surface is documented here so it is not
invented ad hoc:

| Variable                          | Purpose                                                    |
| --------------------------------- | ---------------------------------------------------------- |
| `PORT`                            | local HTTP port, default `3000`                            |
| `NODE_ENV`                        | `development`, `test`, or `production`                     |
| `ALLOW_DEV_AUTH`                  | accept local `Bearer dev-<uid>` tokens; rejected in production |
| `DECISION_WINDOW_SECONDS`         | seconds to submit a connect decision, default `900`       |
| `CALL_RING_TIMEOUT_SECONDS`       | seconds before a ringing call becomes `missed`, default `30` |
| `MAX_BODY_BYTES`                  | JSON body limit, default `65536`, range `1024`-`1048576`   |
| `LIVEKIT_URL`                     | LiveKit Cloud `wss://` project URL                          |
| `LIVEKIT_API_KEY`                 | LiveKit API key                                             |
| `LIVEKIT_API_SECRET`              | LiveKit API secret used to sign room tokens                 |
| `FIREBASE_MODE`                   | `disabled`, `emulator`, or `production`                    |
| `FIREBASE_PROJECT_ID`             | Firebase project id                                        |
| `GCLOUD_PROJECT`                  | emulator project id alias; must match `FIREBASE_PROJECT_ID` |
| `FIREBASE_DATABASE_URL`           | Realtime Database URL for production configuration         |
| `GOOGLE_APPLICATION_CREDENTIALS`  | local path to a service-account JSON file, never committed |
| `FIREBASE_STORAGE_BUCKET`         | Cloud Storage bucket for avatars                           |
| `FIREBASE_AUTH_EMULATOR_HOST`     | Auth emulator host when running locally                    |
| `FIRESTORE_EMULATOR_HOST`         | Firestore emulator host when running locally               |
| `FIREBASE_DATABASE_EMULATOR_HOST` | Realtime Database emulator host when running locally       |
| `JWT_ACCESS_SECRET`               | access token signing key                                   |
| `JWT_REFRESH_SECRET`              | refresh token signing key                                  |
| `TURN_URL`                        | TURN server URL                                            |
| `TURN_SECRET`                     | short-lived TURN credential secret                         |
| `SFU_URL`                         | group-room SFU URL                                         |
| `SFU_API_KEY`                     | SFU API key                                                |
| `SFU_API_SECRET`                  | SFU API secret used to mint short-lived room tokens        |
| `LOG_LEVEL`                       | `debug`, `info`, `warn`, or `error`                        |

Never commit a real value. Use a local `.env` file that is ignored by Git, or a
secret store in deployment. The Firebase Admin SDK and service account are
server-only; do not add them to the Windows client.

## Firebase

Firebase is the primary data platform:

- Firestore for durable records;
- Realtime Database for queue entries, presence leases, and short-lived
  signaling metadata;
- Firebase Auth for phone and email identity;
- Cloud Storage for avatars;
- App Check on client-facing services.

Local development uses the Firebase Emulator Suite. Install the Firebase CLI,
start the emulators, and point the server at them with the emulator environment
variables above. Security rules are production code: keep them in the
repository and test them against the emulator before changing client access.

The Windows client never receives a service account. It calls the Hono API, or
uses tightly scoped Firebase client access governed by security rules and App
Check. Durable reads and writes go through the server.

Root `package.json` is only the private tooling manifest. It does not make the
.NET client depend on Node, and the Hono server keeps its own manifest and
lockfile.

## Troubleshooting

### `graphify: command not found`

The `uv` tool bin directory is not on `PATH`. Run `uv tool update-shell` and
open a new terminal.

### Lefthook does not run

Run `pnpm exec lefthook install` from the repository root. Confirm that
`lefthook.yml` is at the Git root and that the repository is not using a
different `core.hooksPath`.

### `dotnet format` wants to change files

Run `dotnet format apps/client/client.csproj`, review the diff, and commit the
formatting separately from behavior changes.

### The WinForms designer rewrites a file unexpectedly

Designer files are serialization. Do not hand-merge generated code. Reopen the
form in the designer, make the change there, and keep behavior in the partial
class.

### A skill is not picked up

Confirm that `.agents/skills/<name>/SKILL.md` exists, then start a new agent
session. For Codex, use `$graphify`, not `/graphify`.
