# Context and schema extraction

Date: 2026-12-11
Issue: #32
Branch: `chore/issue-32-context-schemas`
Base: `main` at `f00688b` (PR 31 squash merge)

## Outcome

The server now has one typed Hono context module and one Valibot schema tree.
No route, service, or lib module defines a Valibot schema, and no server module
uses class syntax.

## Layout

```text
apps/server/src/context/app-context.ts
apps/server/src/schemas/date-of-birth.schema.ts
apps/server/src/schemas/display-name.schema.ts
apps/server/src/schemas/verify-age.schema.ts
apps/server/src/schemas/profile.schema.ts
apps/server/src/schemas/env.schema.ts
apps/server/src/schemas/firebase-env.schema.ts
```

`context/app-context.ts` owns `AppVariables`, `AppEnv`, `AppContext`,
`AppMiddleware`, `AppRouter`, the typed `appFactory`, and the request/auth
accessors. Middleware uses `appFactory.defineMiddleware`; routers and the app
factory use `appFactory.createApp`.

`lib/app-error.ts` now exposes `appError` as a factory over an `Error` value
instead of an `AppError` class. `isAppError` remains the error boundary check.

## Static checks

```text
rg "\bclass\b" apps/server/src apps/server/tests --glob "*.ts"
No matches found

Search for v.pipe/v.strictObject/v.object/v.picklist outside src/schemas
NO_SCHEMA_DEFINITIONS_OUTSIDE_SCHEMAS

Search for Hono</Context</MiddlewareHandler< outside src/context
Only src/context/app-context.ts
```

## Local evidence

```text
pnpm quality
oxlint: 0 warnings and 0 errors
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (162 owned files at or below 500 lines)
Emoji audit: OK (182 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  13 passed (13)
Tests       113 passed (113)
EXIT 0

pnpm --dir apps/server test:coverage
Test Files  13 passed (13)
Tests       113 passed (113)
Statements 96.21%; branches 92.94%; functions 96.42%; lines 96.15%
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator
Firebase emulators: auth, firestore, database; project demo-hermes
Test Files  1 passed (1)
Tests       4 passed (4)
EXIT 0

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet format apps/client/client.csproj --verify-no-changes --no-restore
EXIT 0
dotnet build apps/client/client.csproj -warnaserror
Build succeeded. 0 Warning(s). 0 Error(s).
dotnet test apps/client/client.slnx --no-build
Passed: 119; Failed: 0; Skipped: 0; Total: 119
```

## Behavior and privacy

This is a structural refactor. Route paths, status codes, Vietnamese messages,
validation rules, logging fields, and privacy behavior are unchanged. The four
emulator tests still run only in the dedicated Firebase workflow; Vitest does
not install Java or start emulators.

## Handoff

F3 still owns Firestore persistence and the transaction requirement. M3 still
owns Date mode matching and the no-fallback rule; M9 still owns limits and
headers. A different agent or human must approve the PR.
