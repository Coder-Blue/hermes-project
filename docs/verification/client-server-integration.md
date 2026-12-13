# Client-server integration verification

Date: 2026-12-13

Branches: `feat/client-server-integration`, `ci/client-release-build`

## What changed

- The client gained an Application layer (contracts, ports, session service)
  and an Infrastructure layer (typed HTTP client, Firebase and dev auth
  gateways, token refresh, composition root).
- Login, Register, Forgot Password, and the new age-verification dialog call the
  server. The main shell loads the real profile, friends, presence,
  conversations, message history, and read receipts.
- Messages, blocks, unfriend, reports, direct-call invites, Spark queue/Date
  mode, Rooms, and Connect/Skip/End decisions call the server.
- The sample data remains only in designer and preview constructors.

## Test-first evidence

The new unit tests were written against the contract before the wiring:

```text
New tests:
  HermesApiClientTests                5
  AuthInfrastructureTests             4
  HermesSessionServiceTests           2
  HermesClientOptionsTests            6
  ServerBackedViewsTests              2
  RealtimeClientTests                 5
```

The earlier failure observed while building the API client:

```text
System.NullReferenceException: Object reference not set to an instance of an object.
  at HermesApiClient.ToApiException
```

That was a real malformed-error path; the parser now handles an envelope without
an `error` object and falls back to a safe Vietnamese message.

## Client gates

```text
dotnet build apps/client/client.csproj -warnaserror
Build succeeded. 0 Warning(s). 0 Error(s).

dotnet format apps/client/client.csproj --verify-no-changes --no-restore
EXIT 0

dotnet test apps/client/client.slnx
Passed!  - Failed: 0, Passed: 143, Skipped: 0, Total: 143
```

## Repository gates

```text
pnpm quality
oxlint: no findings
oxfmt: All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (418 owned files at or below 500 lines)
Emoji audit: OK (438 text files scanned)
EXIT 0
```

## Release publish

```text
dotnet publish apps/client/client.csproj -c Release -r win-x64 --self-contained true
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
  -p:Version=1.0.0 -p:HermesApiUrl=https://api.example.test
  -p:HermesAuthMode=firebase -p:HermesFirebaseApiKey=test-key
publish exit: 0
client.exe present; Assets/Icons present
```

The font assets are staged by `client-build.yml` because they are embedded
resources rather than content files.

## Limits

- The UI was exercised through STA control tests with a fake `IHermesApi`; a
  real two-window manual run requires an interactive desktop and was not
  recorded here.
- Inno Setup is not installed on this host, so the `.exe` installer compile and
  uninstall were not run locally. The workflow compiles it on `windows-latest`.
- WebView2/WebRTC media remains a release blocker; see
  `docs/INTEGRATION.md`.
