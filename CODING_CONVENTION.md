# CODING_CONVENTION.md

## Language and names

- Source, identifiers, comments, tests, commits, and documentation are English.
- Every user-facing string is Vietnamese, written where it is rendered.
- Files are `kebab-case.ts` on the server and `PascalCase.cs` for C# types.
- TypeScript types and C# types are `PascalCase`; values and functions are
  `camelCase` in TypeScript and `PascalCase` for C# methods.
- Constants are `SCREAMING_SNAKE_CASE` in TypeScript only for module-level
  protocol or balance constants.
- Boolean names read as predicates: `isMuted`, `hasMutualDecision`,
  `canStartCall`.
- Name units in identifiers: `timeoutSeconds`, `retryCount`,
  `sparkDurationSeconds`, `pageSize`.

## TypeScript

### Functional core

- Prefer pure functions over mutable services. Pass state in and return new
  state.
- Do not mutate arrays or records. Use spread, `map`, `filter`, `reduce`.
- Model alternatives with discriminated unions. Use an exhaustive `switch` with
  a `never` check for closed sets.
- Keep randomness and time explicit. Pass a `Clock` and an `Rng` or seed.
- Keep I/O at the edges. Domain code does not import Hono, the Firebase Admin
  SDK, or WebSocket types.
- Factories may close over a handle only where a library requires it. Return a
  plain controller object.

### Hono

- One route module per resource. Register it from `src/index.ts`.
- Validate params, query, body, and WebSocket frames with Valibot.
- Keep handlers thin: authenticate, validate, call a service, map a result.
- Return typed JSON responses. Do not return raw errors or stack traces.
- Use middleware for request ids, logging, auth, and error mapping.
- WebSocket frames have a discriminated `type` field and a version.
- Do not put business rules in middleware.

### Validation and errors

- External input is untrusted. Parse, do not cast.
- Return a stable error code and a safe Vietnamese message.
- Log the code, request id, user id, and outcome. Never log tokens, SDP, ICE
  candidates, message bodies, or media.
- Use `Result`-style unions for domain failures; reserve exceptions for
  programmer errors and infrastructure faults.

### Async

- Never leave a promise unhandled.
- Use `AbortSignal` for outbound requests and `AbortController` for timeouts.
- Use `crypto.randomUUID()` for ids.
- Do not use `any`. Use `unknown` at the boundary and parse it.

## C# and WinForms

### General

- Target .NET 10 with nullable reference types and implicit usings enabled.
- Use file-scoped namespaces, four-space indentation, and `var` only when the
  type is obvious from the right side.
- Prefer `record` for DTOs and immutable value objects.
- Prefer expression-bodied members only when they stay readable.
- Use `sealed` for classes not designed for inheritance.
- Do not add a static service locator. Compose dependencies in `Program.cs`.
- Keep files under 500 lines. Split large forms into user controls and
  presenters.

### Async and UI

- `async void` only for event handlers. Every other async method returns
  `Task` or `ValueTask`.
- Accept and forward `CancellationToken` on every I/O call.
- Never use `.Result`, `.Wait()`, or `Thread.Sleep` on the UI thread.
- Use `Control.InvokeAsync` for UI-thread continuations.
- Disable a command while it is running, then restore it in `finally`.
- Show errors in user-facing Vietnamese and log the technical detail.

### WinForms designer

- Treat `InitializeComponent` and `*.Designer.cs` as serialization. Make layout
  changes in the designer when possible.
- Put behavior in the partial class or a presenter, never in the designer file.
- Do not rename controls without updating the designer and every handler.
- Dispose controls, timers, images, and native handles.
- Use `TableLayoutPanel` for resizable layouts, not absolute coordinates.
- Every interactive control has an accessible name.
- Keyboard focus order is deliberate and visible.
- Minimum target size is 44 by 44 pixels where touch is possible.
- Colors and spacing come from shared theme resources, not per-form literals.

### HTTP and media

- Use `IHttpClientFactory` and a typed client per server area.
- Use `System.Text.Json` source generation for request and response types.
- Set timeouts explicitly. Do not rely on the default infinite timeout.
- The WebView2 media bridge uses a versioned message contract with a `type`
  field. Validate every message on both sides.
- Never record or screenshot the media surface without explicit consent and a
  visible indicator.

## Security and privacy

- Do not log or commit secrets.
- Do not trust client-supplied user ids; resolve the user from the token.
- Authorize every Spark, conversation, and signaling action against membership.
- Blocking is immediate and bidirectional.
- Reports contain only what the reporter can see and chose to submit.
- Age-gate logic and suspected-minor handling are release blockers.
- Use the Firebase Admin SDK only in repositories and services. Never ship a
  service account or admin credential in the Windows client.
- Treat Firestore document ids and Realtime Database paths as external input.
  Resolve the user from the token, then authorize the document or path.
- Deny direct client writes by default. Keep Firestore and Realtime Database
  security rules in the repository and test them with the emulator.
- Use Firestore transactions or batched writes for friendship, decision, and
  block transitions. Never build a check-then-write race.
- Rate-limit auth, queue join, decision, message send, and report creation.

## Comments and formatting

- Comments are one or two sentences and explain a non-obvious invariant,
  protocol rule, or platform workaround. Never narrate code.
- Do not write XML documentation comments (`/// <summary>`, `<param>`,
  `<returns>`). Prefer a clear type and member name, then a short plain comment
  only when the reason is not obvious.
- No banner comments, section essays, or changelog comments.
- TypeScript is formatted by oxfmt. Do not hand-align.
- C# is formatted by `dotnet format`. Do not hand-align.
- Markdown is formatted by oxfmt where configured.
- Keep files under 500 lines; target 250.

## Tests

- Always write a failing test before implementing anything. Watch it fail for
  the right reason, then implement until it passes.
- Test names state the behavior: `creates one friendship for a mutual decision`.
- Prefer table tests for state transitions and boundary cases.
- One assertion theme per test. Do not snapshot an entire state object.
- Test refusal paths: unauthorized, blocked, expired, duplicate, and malformed.
- Domain tests do not touch the network or a database.
- Route tests call the Hono app with `app.request()`.
- Do not weaken an assertion to make a test pass.

## Git

- Conventional commits: `feat(spark): ...`, `fix(chat): ...`,
  `test(domain): ...`, `docs(agents): ...`, `chore(tooling): ...`.
- One atomic outcome per commit. Do not mix formatting and behavior.
- Commit messages contain no emojis.
- Branches: `feat/issue-<id>-<slug>`, `fix/issue-<id>-<slug>`,
  `docs/issue-<id>-<slug>`, `chore/issue-<id>-<slug>`.
- Run `pnpm quality` and the C# checks before pushing. Lefthook repeats the
  fast gates on commit and the full gate on push.
