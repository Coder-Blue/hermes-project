# Hermes

Hermes is a Windows social app for meeting strangers and friends through live
video. A Spark is a short random one-to-one call. A Room is a small group call
for three to five people, closer to a Discord server call than a random match.
When two people enjoy a Spark, both can choose to connect. If the choice is
mutual, they become friends and can keep chatting and calling each other back.

Date mode is an optional filter for one-to-one Sparks. When it is on, the
matcher uses the profile fields each user marked as matchable, such as hobbies,
gender, language, and smoking preference, to suggest a more compatible call.
Both people still choose whether to connect.

The product takes its cues from four places:

- OmeTV for the random, low-friction video encounter.
- Tinder for the mutual opt-in that turns a chance meeting into a match.
- Zalo for Vietnamese-first messaging, presence, and everyday social habits.
- Discord for persistent circles, voice rooms, and community tooling over time.

Hermes gives people control from the first second. A Spark opens straight into
a live video call, and a side chat runs alongside it. Nothing is recorded by
default. Mute, camera off, leave, report, and block stay within reach, not
buried three menus deep.

## Product loop

```text
Open app
  -> Join the Spark queue, enable Date mode, or open a Room
  -> 1:1 Spark, profile-guided date match, or 3-5 person group call
  -> Live video starts; text chat runs alongside
  -> Either person can mute, turn off camera, or leave instantly
  -> Call ends
  -> Both answer "Connect?" privately
  -> Mutual yes: friendship, chat, call-back
  -> Not mutual: both return to the queue with no rejection signal
```

Friends can chat asynchronously, see presence, start a direct call, open a Room
for three to five people, and later join shared Circles. The initial release
focuses on the Spark, date mode, group Rooms, mutual connect, friendship,
one-to-one chat, and call-back loop.

## Stack

| Area               | Technology                                                             |
| ------------------ | ---------------------------------------------------------------------- |
| Windows client     | .NET 10, C# 14, WinForms, WebView2 media surface                       |
| Backend            | Node.js 24, TypeScript, Hono, `@hono/node-server`                      |
| Realtime           | Hono WebSocket signaling, WebRTC media, SFU for group rooms, TURN fallback |
| Data               | Firebase (Firestore primary, Realtime Database for presence and queue) |
| Validation         | Valibot at every server boundary                                       |
| Client HTTP        | `HttpClient` and `System.Text.Json` source generation                  |
| Backend tests      | Vitest                                                                 |
| Client tests       | xUnit under `apps/client/Tests`                                        |
| TypeScript tooling | oxlint, oxfmt, vendored anti-slop rules                                |
| C# tooling         | `dotnet format`, analyzers, warnings as errors                         |
| Git hooks          | Lefthook                                                               |
| Agent context      | Graphify, Context7, shared skills in `.agents/skills`                  |

The stack is deliberately boring. The interesting problem is trust between
strangers, not a novel framework.

## Repository layout

```text
apps/
  client/                 .NET 10 WinForms desktop client
    client.csproj
    Program.cs
    Auth/                 login, register, and password recovery flows
    Components/           reusable buttons, inputs, dialogs, feedback,
                          brand pane, layouts, and icon navbar
    Core/                 theme, icons, and pure validation
    Main/                 shell and rooms, chats, friends views
    Tests/                xUnit project and STA test helpers
  server/                 Hono 5 API with the M1-M9 slices
    src/app.ts            app factory, middleware, health, ready, and metrics
    src/routes/           auth, profile, spark, friends, chat, rooms, calls, reports, realtime
    src/repositories/     ports and in-memory/Firebase adapters
    src/middleware/       request id, error, auth, and Valibot parsing
docs/
  DEVELOPMENT.md          local setup, commands, graphify, skills
  VERIFICATION.md         recorded evidence from real command runs
  GITHUB.md               language statistics policy
  adr/                    architecture decision records
scripts/                  repository checks for size and emoji
tools/oxlint/anti-slop/   vendored anti-slop Oxlint plugin
.agents/                  shared skills, rules, workflows, Antigravity config
.codex/                   Codex agents, hooks, and Graphify skill
.opencode/                OpenCode config, agents, plugin, and Graphify skill
```

## Quick start

The root `package.json` is a private tooling manifest for oxlint, oxfmt,
Lefthook, and repository scripts. It is not a runtime dependency of the .NET
client or the Hono server. The server keeps its own `apps/server/package.json`
and lockfile so it can deploy independently.

Prerequisites:

- Windows 10 or Windows 11 for the WinForms client.
- .NET 10 SDK.
- Node.js 24 and pnpm 12.
- Git.

Backend:

```bash
cd apps/server
pnpm install
pnpm dev
```

The API listens on `http://localhost:3000`. `GET /health` returns:

```json
{ "status": "ok", "service": "hermes-server" }
```

Windows client:

```powershell
dotnet restore apps/client/client.csproj
dotnet run --project apps/client/client.csproj
```

The client reads `HERMES_API_URL` (default `http://localhost:3000`) and
`HERMES_AUTH_MODE` (`dev` or `firebase`). With the default `dev` mode, the
server must run with `NODE_ENV=development` and `ALLOW_DEV_AUTH=true`. Firebase
mode requires `HERMES_FIREBASE_API_KEY`. The release workflow passes
`HERMES_API_URL`, `HERMES_AUTH_MODE`, and `HERMES_FIREBASE_API_KEY` as build
properties. See [docs/INTEGRATION.md](docs/INTEGRATION.md).

Repository tooling:

```bash
pnpm install
pnpm quality
```

## Quality gates

TypeScript and repository checks:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm check:lines
pnpm check:emoji
```

C# checks:

```powershell
dotnet format apps/client/client.csproj --verify-no-changes
dotnet build apps/client/client.csproj -warnaserror
```

CI runs the lint gates, the server and emulator test gates, and the release
pipelines:

- `.github/workflows/ts-lint.yml`
- `.github/workflows/csharp-lint.yml`
- `.github/workflows/vitest.yml`
- `.github/workflows/firebase-emulator-tests.yml`
- `.github/workflows/client-build.yml` (tag `v*` builds the portable zip and
  Windows installer, then publishes a GitHub Release)
- `.github/workflows/server-image.yml` (tag `v*` publishes a multi-arch server
  image to GHCR)

All workflows publish their status through named GitHub environments, so the
results also appear in the repository Deployments section. Release tags look
like `v1.0.1`. The Vercel runbook is
[docs/DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md); the Azure + DuckDNS runbook is
[docs/DEPLOY-AZURE.md](docs/DEPLOY-AZURE.md); the general VPS runbook is
[docs/DEPLOY.md](docs/DEPLOY.md).

## Documentation

Start with the document that matches your role:

- [AGENTS.md](AGENTS.md): canonical rules for every agent runtime.
- [AGENT_DIRECTORY.md](AGENT_DIRECTORY.md): roles, ownership, skills, dispatch.
- [CODING_CONVENTION.md](CODING_CONVENTION.md): TypeScript, C#, and WinForms rules.
- [CODEBASE.md](CODEBASE.md): what exists now and the planned boundaries.
- [TARGET.md](TARGET.md): product brief and acceptance criteria.
- [SKILL.md](SKILL.md): installed skills and routing.
- [CI_CD_PIPELINE.md](CI_CD_PIPELINE.md): gates, evidence, and review.
- [CONTRIBUTE.md](CONTRIBUTE.md): contribution entry point.
- [SECURITY.md](SECURITY.md): threat model and reporting.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): local workflow.
- [docs/INTEGRATION.md](docs/INTEGRATION.md): client-server wiring and runtime
  configuration.
- [docs/DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md): Vercel Functions, Redis,
  Cloudflare TURN, and Vercel Cron.
- [docs/DEPLOY-AZURE.md](docs/DEPLOY-AZURE.md): Azure VM and DuckDNS deployment.
- [docs/TURN-AZURE.md](docs/TURN-AZURE.md): coturn for 1:1 calls on Azure.
- [docs/DEPLOY.md](docs/DEPLOY.md): general Docker Compose VPS runbook.
- [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md): metrics and the smoke command.
- [docs/RELEASE-CLIENT.md](docs/RELEASE-CLIENT.md): Windows release pipeline.
- [docs/VERIFICATION.md](docs/VERIFICATION.md): evidence record.
- [docs/GITHUB.md](docs/GITHUB.md): language statistics policy.

## Status

The server implements the M1-M9 slices (auth and age gate, profile and Date
mode, queue and matching, decisions and friendship, chat, rooms, realtime
signaling, direct calls, SFU boundary, and hardening) with in-memory adapters
and Firebase adapters behind the same ports. `PERSISTENCE=firestore` composes
Firebase Auth, Firestore, and the Realtime Database queue; the default stays
in memory for tests and local work.

The Windows client now talks to the server for sign-in, age verification,
profiles, friends/presence, conversations/messages, read receipts, queue and
Date mode, rooms, decisions, reports, blocks, direct calls, realtime domain
events, and media signaling over an authenticated WebSocket. A WebView2 surface
captures camera and microphone for peer-to-peer Sparks and direct calls with
short-lived TURN credentials, joins LiveKit group Rooms, shows connection
quality, drops to audio when the link stays poor, and carries a private side
chat during the call. Chat typing frames update the active conversation. The
Windows session is encrypted with DPAPI under the current Windows user, so the
client restores a valid saved session on launch and clears it on sign-out or an
invalid credential. `GET /metrics` exposes latency and status counters for a
future monitoring backend. Manual Windows verification of real devices remains
before release.

## License

See [LICENSE](LICENSE).
