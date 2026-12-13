# Server Firestore composition verification

Date: 2026-12-13

Branch: `feat/server-firestore-composition`

## What changed

- `PERSISTENCE=firestore` selects the Firebase Auth verifier, Firestore
  repositories, and the Realtime Database queue in `createRealtimeServerApp`.
  The default stays `memory` for unit tests and local work.
- Production Firebase now fails startup unless `PERSISTENCE=firestore`, and
  Firestore persistence refuses a disabled Firebase configuration.
- `ProfileRepository.applyPatch` applies a patch inside a repository
  transaction. The in-memory and Firestore adapters both keep concurrent
  patches to different fields.
- `BlockRepository.blockedPeerIds` resolves both block directions in one batch
  call, and the conversation list uses it instead of one check per row.
- `createFirebaseAuthApp` now accepts `FIREBASE_DATABASE_URL` for the Realtime
  Database queue and builds an emulator URL from
  `FIREBASE_DATABASE_EMULATOR_HOST`.

## Test-first evidence

The new contract and route tests failed before the implementation:

```text
TypeError: repo.applyPatch is not a function
TypeError: blocks.blockedPeerIds is not a function
AssertionError: expected [Function] to throw an error
AssertionError: expected +0 to be 1
```

After the implementation:

```text
pnpm --dir apps/server test
Test Files  76 passed (76)
Tests       511 passed (511)
```

## Full static gate

```text
pnpm quality
oxlint: no findings
oxfmt: All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (384 owned files at or below 500 lines)
Emoji audit: OK (407 text files scanned)
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
```

## Emulator run

Local Java 21 was supplied from a portable Temurin JRE because the host PATH
had no Java. The Firebase emulator suite includes the new
`tests/firebase/firestore-composition.emulator.test.ts`, which boots the default
runtime with `PERSISTENCE=firestore` against Auth, Firestore, and Realtime
Database, writes a profile, joins the queue, creates a room, restarts the app,
and reads the same durable state.

```text
pnpm --dir apps/server test:emulator
Test Files  14 passed (14)
Tests       88 passed (88)
Script exited successfully (code 0)
Emulators: auth, firestore, database; project: demo-hermes
```

The composition test asserts `/ready` reports `authVerifier`, `firestore`, and
`database` as ready, and that no credential or token is returned to the client.
