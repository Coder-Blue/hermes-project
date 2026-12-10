# Hermes server

Hono API scaffold and Firebase data adapters for the Hermes Windows app.
All files in this change live in `apps/server`. Existing routes and the Windows
client are unchanged. The data layer is ready for API integration; running the
client does not automatically connect its demo screens to these repositories.

## Start here

- [API_INTEGRATION.md](API_INTEGRATION.md): composition, auth, methods and effects.
- [DATA_CONTRACT.md](DATA_CONTRACT.md): invariants, privacy and data placement.
- [FIREBASE_OPERATIONS.md](FIREBASE_OPERATIONS.md): cloud configuration, deployment
  and recovery steps.
- [VERIFICATION.md](VERIFICATION.md): actual commands and results.

## Implemented data adapters

| Adapter | Responsibility |
| --- | --- |
| accounts | Verified Auth identity, 18+ gate, device credentials and revocation |
| profiles / visibleProfiles | Basic profile and authorized peer profile reads |
| dateSettings | Private opt-in fields and explicit preferences for the matcher |
| sparks | Queue claims, session state, private decisions, mutual friendship |
| chat | Spark, direct and room messages; history, delivery/read receipts |
| calls | Friend-only call invitations, acceptance, end and expiry |
| rooms | Membership, owner, three-person readiness and five-person cap |
| safety | Directed blocks, bidirectional access denial and transport effects |
| reports / moderation | Visible-context reports, priority, moderator restrictions |
| realtime | Leased queue mirrors, presence and typing with safety versions |
| matchingHistory | Exit facts and monotonic cooldown persistence |
| avatars | Private Storage, validated image uploads and authorized reads |
| appAttestation | App Check verification against a server-configured app allowlist |

Firebase Auth owns passwords and refresh tokens. Firestore is authoritative;
Realtime Database mirrors leased ephemeral data. Storage is optional on the real
project and is currently tested with the emulator, per the owner's choice.

API handlers, WebSocket events, matching policy, SFU/TURN, notifications and
Windows UI integration remain the responsibility of their respective owners.
There are no new HTTP routes in this change. `/health` checks the Hono process,
not Firebase connectivity.

## Local development

Run from the repository root. Requirements: Node.js 24, pnpm, and Java 21+ for
emulators. Root lint tooling must be installed separately to run `pnpm quality`.

```bash
pnpm --dir apps/server install --frozen-lockfile
pnpm --dir apps/server dev
```

Server: `http://localhost:3000`; health: `http://localhost:3000/health`.

Start emulators for interactive development:

```bash
pnpm --dir apps/server firebase:emulators
```

The local `demo-hermes` project requires no Google account, private key, billing
account or real Firebase services. UI: `http://127.0.0.1:4000`. Ports: Auth 9099,
Firestore 8080, Realtime Database 9000, Storage 9199; hub/logging 4400/4500.
Only run one emulator suite at a time.

The prepared Java runtime on this workstation can be selected in PowerShell:

```powershell
$env:JAVA_HOME = "$PWD\apps\server\.firebase\tools\jdk-21.0.13.1+2-jre"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
```

This runtime is ignored local tooling; collaborators install Java 21+ themselves.

## Verification

```bash
pnpm --dir apps/server test
pnpm --dir apps/server typecheck
pnpm --dir apps/server build
pnpm --dir apps/server test:firebase
```

`test` runs unit and existing route tests without Java. `test:firebase` starts
Auth/Firestore/Realtime Database/Storage emulators, runs integration tests,
then stops them. Do not start interactive emulators alongside it. Tests use
`.env.example`, require emulator mode and a demo project, and never target the
real project. Workflow tests allow 30 seconds for many emulator round trips and
transaction contention. Typecheck covers production code and tests; build
emits production code only.

Run static gates from the repository root:

```bash
pnpm quality
pnpm exec oxlint apps/server/src apps/server/test
```

All direct client reads and writes are denied by the checked-in Firestore,
Realtime Database and Storage rules. Admin access bypasses these rules; API
identity, device-session checks and scoped IAM are required.

## Real project

The team's public project id and database URL are in `.env.production.example`.
The ignored local `.env.production` also references the user-supplied credential
file outside the repository. Neither private key material nor this local file
belongs in a PR. Cloud Firestore and Realtime Database reads have been verified;
this change does not deploy rules/indexes or write test data to the real project.

The application does not automatically read `.env`. Export the variables before
startup or use Node's `--env-file`. Real service mode uses Application Default
Credentials and rejects all emulator host variables. Emulator mode requires all
three database/Auth hosts, a demo project and non-production `NODE_ENV`; Storage
hosts, when present, must agree and the bucket must belong to the demo project.

App Check must be integrated and configured by the API/client owners before
release. Windows needs an appropriate custom attestation/provider design;
creating an Admin App Check client does not enable attestation automatically.

## Documentation provenance

Context7: `/firebase/firebase-admin-node/v14.5.1`, `/open-circle/valibot/v1.6.0`,
`/websites/firebase_google`, `/lovell/sharp` (installed sharp 0.35.6).

- [Firebase Admin setup](https://firebase.google.com/docs/admin/setup)
- [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Storage emulator](https://firebase.google.com/docs/emulator-suite/connect_storage)
- [Security rule testing](https://firebase.google.com/docs/rules/unit-tests)
