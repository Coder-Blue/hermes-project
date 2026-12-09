# AGENTS.md

`hermes-project` is **Hermes**, a Windows social app. Strangers meet in a short
random video Spark, both choose privately whether to connect, and a mutual
choice becomes a friendship with chat and call-back.

The repository is the source of truth for the implementation. `TARGET.md`
records the product brief. `CODEBASE.md` describes what exists. When they
disagree, fix the code or write an ADR; do not quietly rewrite the brief.

## Stack

- Windows client: .NET 10, C# 14, WinForms, WebView2 media surface.
- Backend: Node.js 24, TypeScript, Hono, `@hono/node-server`.
- Validation: Valibot at every server boundary. Do not add Zod.
- Data: Firebase is planned (Firestore primary, Realtime Database for presence
  and queue); no database is wired yet.
- Realtime: Hono WebSocket signaling, WebRTC media, TURN fallback.
- Tests: Vitest for the server; xUnit for the client under `apps/client/Tests`.
- Lint: oxlint with vendored anti-slop rules, oxfmt, `dotnet format`, analyzers.
- Hooks: Lefthook.
- Agent context: Graphify, Context7, and shared skills in `.agents/skills`.

## Commands

Run repository tooling from the root:

| Task                        | Command                                                       |
| --------------------------- | ------------------------------------------------------------- |
| Install root tooling        | `pnpm install`                                                |
| Install server dependencies | `pnpm --dir apps/server install`                              |
| Lint TypeScript             | `pnpm lint`                                                   |
| Autofix lint spacing        | `pnpm lint:fix`                                               |
| Format                      | `pnpm format`                                                 |
| Format check                | `pnpm format:check`                                           |
| Typecheck server            | `pnpm typecheck`                                              |
| File budget                 | `pnpm check:lines`                                            |
| Emoji audit                 | `pnpm check:emoji`                                            |
| Full static gate            | `pnpm quality`                                                |
| Run server                  | `pnpm --dir apps/server dev`                                  |
| Test server                 | `pnpm --dir apps/server test`                                 |
| Build server                | `pnpm --dir apps/server build`                                |
| Format client               | `dotnet format apps/client/client.slnx`                       |
| Verify client formatting    | `dotnet format apps/client/client.slnx --verify-no-changes`   |
| Build client                | `dotnet build apps/client/client.csproj -warnaserror`         |
| Test client                 | `dotnet test apps/client/client.slnx`                         |
| Install hooks               | `pnpm exec lefthook install`                                  |

`pnpm install` runs `lefthook install` through the `prepare` script. The
checked-in `lefthook.yml` runs lint and format checks on staged files, the file
and emoji audits, and the C# format check before commit. Pre-push runs the full
static gate and the C# build.

## Architecture

```text
apps/client/
  Program.cs              WinForms entry point
  Auth/                   sign-in, sign-up, and password recovery flows
  Components/             React-style reusable UI: buttons, inputs, dialogs,
                          feedback, brand pane, layouts, and icon navbar
  Core/                   theme, icons, and pure validation
  Main/                   signed-in shell and rooms, chats, friends views
  Tests/                  xUnit project and STA test helpers
  Application/            planned use cases and view models
  Domain/                 planned client models and rules
  Infrastructure/         planned HTTP, WebSocket, WebView2 media bridge

apps/server/
  src/index.ts            Hono app, routes, and exported fetch handler
  src/dev.ts              local Node server
  src/routes/             planned route modules
  src/domain/             planned pure matching, connect, and safety rules
  src/services/           planned use cases and orchestration
  src/realtime/           planned queue, presence, and signaling
  src/repositories/       planned Firebase adapters
  src/lib/                planned config, errors, logging, validation
```

Dependency direction is one-way:

```text
routes -> services -> domain
services -> repositories
realtime -> services -> domain
```

`domain/` must stay pure: no Hono context, no Firebase Admin SDK, no WebSocket
object, no `Date.now`, and no `Math.random`. Pass a clock and a seeded or
injected random source when behavior depends on time or chance.

The server is the source of truth for queue, Spark, connect, friendship, block,
and message state. The client renders server state and never invents a match.
State transitions are idempotent and carry a request id or idempotency key.

## Non-negotiable rules

- **Control from the first second.** Joining the queue starts a live video call
  immediately. Every user can mute, turn off camera, leave, block, or report at
  any time. Never auto-record, auto-capture a frame, or hide the camera state.
- **Tests before implementation.** Always write a failing test before
  implementing anything. Start with the smallest test that states the behavior,
  watch it fail for the right reason, then implement until it passes. A bug fix
  starts with a regression test.
- **No public rejection.** A one-sided connect decision produces no event that
  reveals the decision. Do not add "who liked you" mechanics without a product
  decision and an ADR.
- **Group rooms are first-class.** A Room holds three to five participants. The
  server enforces the cap, authorizes every participant, and removes a blocked
  participant immediately. Never trust a client-supplied participant list.
- **Date mode is opt-in.** Use only the profile fields a user marked as
  matchable and the preferences they set. Never infer sensitive traits, expose a
  compatibility score, or send a rejection reason.
- **Vietnamese user copy.** Every user-facing string is Vietnamese. Code,
  identifiers, comments, tests, docs, and commits are English.
- **No emojis.** Not in code, comments, UI, docs, commits, or logs. Use text or
  an icon asset.
- **File budget.** No owned `.cs`, `.ts`, `.mjs`, `.json`, or `.md` file over
  500 lines. The vendored anti-slop plugin and generated files are exempt.
- **Minimal comments.** Explain a non-obvious invariant, protocol constraint,
  or platform workaround. Never narrate code.
- **No XML doc comments.** Do not add `/// <summary>` blocks or other XML
  documentation comments to code. Use a short plain comment only when the
  invariant cannot be expressed by a clear name or type.
- **No secrets in the repository.** Tokens, TURN credentials, signing keys, and
  connection strings live in environment variables or a secret store.
- **Blocking is immediate.** A block must stop matching, messaging, and calls
  for both sides in the same request path.
- **Evidence.** A gate is not passed until the command output is visible.

## TypeScript rules

- Prefer pure functions and readonly data. Use discriminated unions for state
  and exhaustive `switch` with a `never` check for closed sets.
- Validate every external input with Valibot: request body, query, params,
  WebSocket payload, and environment configuration.
- Return stable error codes and a safe message. Do not leak stack traces,
  tokens, or raw provider errors.
- Keep Hono handlers thin: parse and validate, call a service, map the result
  to a response.
- Keep I/O at the edges. Domain functions receive data and return data.
- The Firebase Admin SDK is server-only. Never ship a service account or admin
  credential in the Windows client. Client access goes through the API or
  tightly scoped security rules.
- Treat Firestore document ids and Realtime Database paths as external input.
  Resolve the user from the token, then authorize the document or path against
  that user.
- Use Firestore transactions or batched writes for friendship creation, connect
  decisions, and block transitions. Do not use a read-then-write race.
- Use `crypto.randomUUID()` for request and idempotency ids, not ad hoc strings.
- Never use `any`. If a cast is genuinely safe, add a `SAFETY:` comment that
  states the checked invariant.
- Do not suppress anti-slop rules or weaken their severity. Fix the code.
- `require-readable-spacing` is autofixable. Run `pnpm lint:fix` then
  `pnpm format` before deciding a finding is real.

## C# and WinForms rules

- Treat `InitializeComponent` and `*.Designer.cs` as a serialization format.
  Put behavior in the partial class or a presenter, not in designer files.
- `async void` is allowed only for event handlers. Everything else returns
  `Task` or `ValueTask` and accepts a `CancellationToken`.
- Never block the UI thread with `.Result`, `.Wait()`, or `Thread.Sleep`.
- Use `Control.InvokeAsync` for UI-thread continuations. Do not call `Invoke`
  from an async continuation that can deadlock.
- Keep forms presentational. Business rules live in application services or
  presenters, not in click handlers.
- Use `HttpClient` through `IHttpClientFactory`, with a typed client per server
  area. Reuse connections; do not create a client per request.
- Use `System.Text.Json` with source-generated contexts for DTOs.
- Use `record` types for immutable DTOs and value objects.
- Dispose controls, timers, media handles, and subscriptions. WinForms does not
  garbage-collect native handles for you.
- The media surface is hosted in WebView2; see `docs/adr/0002-media-surface.md`.
- No static service locator. Prefer constructor injection and explicit
  composition in `Program.cs`.
- Keep methods short and name units in identifiers, for example
  `timeoutSeconds`, `retryCount`, `sparkDurationSeconds`.

## Realtime and privacy rules

- Signaling messages are validated and authorized against the Spark session or
  Room. A user may only signal for a session or room they belong to.
- Room membership, the five-person cap, and block eviction are server-side
  decisions. Never trust a client-supplied participant list.
- Group media uses an SFU with short-lived, room-scoped tokens.
- Date mode matching reads only opt-in profile fields. Never log preferences or
  use them to infer a sensitive trait.
- TURN credentials are short-lived and issued per session.
- Logs include ids and outcomes, never SDP bodies, ICE candidates, tokens, or
  media.
- No recording, no server-side frame sampling, and no hidden screenshots.
- A report attaches metadata the reporter can see: session id, category, and
  their description. Media is not uploaded by default.
- Age gate and suspected-minor handling are release blockers, not follow-ups.

## Multi-agent workflow

The canonical roster, ownership map, and dispatch template live in
`AGENT_DIRECTORY.md`. The sequence is:

```text
architecture -> implementation -> integration -> independent review -> merge
```

The reviewer must be a different agent instance from the author. The reviewer
checks every gate in `CI_CD_PIPELINE.md` and records the commands and output in
the pull request. Do not self-approve.

Runtime definitions are mirrored:

- OpenCode: `.opencode/agents/`
- Codex: `.codex/agents/`
- Antigravity and shared runtimes: `.agents/agents/`

## Skills

Load the skill before starting work it owns. The routing table in
`AGENT_DIRECTORY.md` and the inventory in `SKILL.md` are authoritative.

Non-negotiable routing:

1. Run `graphify query "<question>"` before the first grep or source read for a
   codebase question when `graphify-out/graph.json` exists.
2. Use `context7` before changing a third-party API. Cite the retrieved library
   and version in the pull request.
3. Load `hono` for Hono routing, middleware, validation, streaming, or tests.
4. Load `winforms-expert` and `modern-csharp` before editing the Windows client.
5. Load `thermo-nuclear-code-quality-review` and `untangle-codebase` audits
   only from the reviewer role, not the author role.
6. Load `impeccable` and `design-taste-frontend` before UI polish.
7. Load `ponytail` for the smallest complete change and `caveman` when the user
   asks for terse communication.

Do not install, update, or vendor a skill inside a feature branch. Skill changes
travel in their own change with provenance in `skills-lock.json`.

## Anti-slop

`tools/oxlint/anti-slop` is vendored from `dmmulroy/anti-slop` through the
`install-anti-slop` skill. Provenance is in `tools/oxlint/anti-slop/UPSTREAM.md`
and the pinned commit is in `skills-lock.json`.

The plugin is registered in `.oxlintrc.json` at error level, next to
`oxc/no-accumulating-spread`. `oxfmt` owns formatting through `.oxfmtrc.json`.
Do not suppress a rule, weaken its severity, or add an unsafe cast to make lint
pass.

## graphify

This project has a knowledge graph at `graphify-out/` with god nodes,
community structure, and cross-file relationships.

When the user types `/graphify` in OpenCode or `$graphify` in Codex, use the
installed Graphify skill or instructions before doing anything else.

Rules:

- When `graphify-out/graph.json` exists, run `graphify query "<question>"`
  before the first grep, search, or source-file read for a codebase question.
  Put this rule in every subagent prompt that explores code. Read raw files only
  for lines the graph or an earlier read already located.
- Use `graphify path "<A>" "<B>"` for relationships and
  `graphify explain "<concept>"` for focused concepts.
- Dirty `graphify-out/` files are expected after hooks or incremental updates.
  Do not skip Graphify because the graph is dirty.
- If `graphify-out/wiki/index.md` exists, use it for broad navigation instead of
  raw source browsing.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review or when
  query, path, and explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current
  (AST-only, no API cost).
- `graphify-out/` is generated locally and ignored by Git. Rebuild it after
  code changes; do not commit the cache or generated HTML.

## Evidence

Every change must leave reproducible evidence: lint output, format check,
typecheck, build output, test output, a request trace, or a screenshot. Do not
claim a gate passed without the command output that proves it. Record durable
evidence in `docs/VERIFICATION.md` when it matters beyond one pull request.
