# Firebase configuration and local tests (F1)

Owner: iamzyzy. F1 is integrated locally on `feat/issue-1-auth-age-gate` at
the owner's request, alongside the other contributor's M1 code. The owner
handles commits, push, and the existing PR. No GitHub mutation is authorized.

## Projects and access

- Local: `demo-hermes`, explicitly selected by the emulator commands.
- Staging alias: `hermes-project-209b6`, supplied by the project owner.
- Read-only CLI checks confirmed project access and ACTIVE state, the default
  Firestore database, and the default Realtime Database in `asia-southeast1`.
  No rules or indexes have been deployed.

On a new machine, run `pnpm exec firebase login`, then
`pnpm exec firebase projects:list` and confirm the staging project appears.
Enter the authorization code in the terminal when prompted. Do not commit
credentials. Keep Firestore and Database in locked mode while adapters are pending.
Staging deployment belongs to F10, after the adapter and rules milestones.

Staging Database URL:
`https://hermes-project-209b6-default-rtdb.asia-southeast1.firebasedatabase.app`.
This URL is in the production configuration example and contains no secret.

## Prerequisites

Use Node.js 24, pnpm, and Java 21 or later. Set `JAVA_HOME` to that Java
installation and put its `bin` directory first on `PATH`. A Java 8 installation
on `PATH` is insufficient for this setup.

`firebase-tools` is pinned to 15.37.0 as a root development dependency. It is not
a server runtime dependency. Its `protobufjs` and `re2` installation scripts are
explicitly allowed in `pnpm-workspace.yaml`.

From a clean checkout:

```powershell
pnpm install --frozen-lockfile
pnpm --dir apps/server install --frozen-lockfile
pnpm firebase:emulators
```

The first start downloads emulator binaries and needs network access. Subsequent
starts use the local Firebase cache. No Firebase login or production credential
is needed for `demo-hermes`.

| Service | Local address |
| --- | --- |
| Authentication | `127.0.0.1:9099` |
| Firestore | `127.0.0.1:8080` |
| Realtime Database | `127.0.0.1:9000` |
| Emulator UI | `127.0.0.1:4000` |
| Emulator hub | `127.0.0.1:4400` |
| Logging | `127.0.0.1:4500` |
| Firestore UI WebSocket | `127.0.0.1:9150` (CLI default) |

All configured listeners bind to loopback. Stop the suite with Ctrl+C.

## Server environment and handoff

`apps/server/.env.example` describes the future live Firebase connection:

```dotenv
FIREBASE_MODE=production
FIREBASE_PROJECT_ID=hermes-project-209b6
FIREBASE_DATABASE_URL=https://hermes-project-209b6-default-rtdb.asia-southeast1.firebasedatabase.app
```

It disables dev authentication and contains no user-specific filesystem path.
F1 validates these values only. It does not initialize the Admin SDK or connect
auth/data to Firebase. Auth returns `AUTH_NOT_CONFIGURED` without an injected
verifier. Actual Auth and user/profile adapters remain F2/F3; switching modes
does not make an unimplemented adapter available.

For emulator development, copy `apps/server/.env.emulator.example` to
`apps/server/.env` if no `.env` exists, then start `pnpm server:dev` in another
terminal. It sets `FIREBASE_MODE=emulator`, project `demo-hermes`, and all three
loopback hosts. It enables `ALLOW_DEV_AUTH` so the M1 auth routes can be
exercised with `Bearer dev-<uid>`; production Firebase and `NODE_ENV=production`
reject that flag. The emulator CLI also supplies hosts/project for automated
tests. F1 does not add Firebase authentication to the app in this mode.

Valibot rejects unknown modes, invalid project ids or Database URLs, partial
emulator configuration, conflicting project ids, non-loopback emulator hosts,
emulators in production, and development authentication with production Firebase.
Production mode cannot be combined with emulator host variables. Leave the mode
unset or use `disabled` for the existing provider-neutral app factory.

M1 ports and user contract tests exist on this shared branch; ProfileRepository
and its M2 contract suite are absent. Keep future adapters behind those ports.
API hosting, public URLs, firewall changes, and staging deployment are outside
F1; staging integration and smoke runs belong to F10. No public API was deployed.

## Rules, indexes, and fixture data

Both rule files deny every direct client read and write, including authenticated
clients. Privileged server adapters will authorize requests separately. Narrow
read grants and comprehensive participant/owner rules belong to F9 after the
repository access patterns exist. No speculative indexes are included.

Run the baseline rule checks with either command:

```powershell
pnpm firebase:test
pnpm --dir apps/server test:emulator
```

The command starts Auth, Firestore, and Database, runs Vitest, and shuts down the
suite even if a test fails. Tests create an anonymous Auth user, a Firestore
`users/<uid>` document, and a Database `presence/<uid>` entry via emulator-only
admin access. Fixture values contain only `fixture: true`. Tests then verify
that unauthenticated and authenticated clients cannot read or overwrite data,
including their own user and presence entries. Tokens are kept in memory.

No seed files, real user data, credentials, media, or emulator exports are
committed. Tests start without imported data, and data disappears on shutdown.
Manual exploration can use the Emulator UI. Emulator debug logs and local state
are ignored by Git.

## Automatic checks

The existing `.github/workflows/vitest.yml` now runs on every push and PR. It
typechecks the server and tests, enforces coverage, builds the server, and runs
the emulator rules suite with Java 21 and no cloud credentials. A failing test
fails `vitest-server-tests` in GitHub Checks. The unit and emulator suites
use separate Vitest configs; both test filenames end in `.test.ts`.
The workflow has been validated locally and passed a GitHub-hosted run on
2026-12-11; see `docs/verification/pr-28-review.md`.

## Documentation used

Context7 library `/firebase/firebase-tools/v15.37.0` was retrieved on
2026-12-10 for `emulators:start`, `emulators:exec`, and demo project behavior.
Also checked the official [Auth emulator guide](https://firebase.google.com/docs/emulator-suite/connect_auth),
[Firestore emulator guide](https://firebase.google.com/docs/emulator-suite/connect_firestore),
and [Database emulator guide](https://firebase.google.com/docs/emulator-suite/connect_rtdb).
