# Realtime Database queue and presence adapter (F4)

Owner: iamzyzy (Vy Phan). Composition handoff: Carliouz (Phuc).
Branch: `feat/firebase-f4`.
Base: `8c2f574`, after merged M1, F1, M2, F2, F3, and M3.

## Storage contract

`createRealtimeQueueRepository(db, options)` implements the merged M3
`QueueRepository` port without modifying `src/repositories/queue-repository.ts`,
`src/services/spark-service.ts`, `src/app.ts`, or client files. It receives an
explicit server-side Admin `Database` client (or narrow `RealtimeDatabaseClient`)
and optional `clock` and `queueEntryTtlMs` (default `300_000` ms).

- `queue/<uid>` stores ephemeral fields only: `joined_at`, `date_mode`, and
  `expires_at`. No birth date, profile preference, compatibility score, or
  durable Spark/match history is stored in Realtime Database.
- `presence/<uid>` stores `online`, `updated_at`, and `expires_at`.
- Identity comes strictly from the `<uid>` key segment, validated against
  Realtime Database forbidden characters (`.`, `$`, `#`, `[`, `]`, `/`, ASCII
  control characters, and `__*__`), never from embedded payload fields.

Physical storage schemas live in `src/schemas/realtime-database.schema.ts`.
Record projection and error redaction live in
`src/repositories/firebase/realtime-records.ts`.

## Atomic claim, onDisconnect, and lease expiry

- `claim(userId)` and `dequeue(userId)` execute an atomic Realtime Database
  `ref.transaction(..., undefined, false)` against `queue/<uid>`. Initial
  speculative `null` invocations return `null` so uncached second clients still
  verify against the server; only the single transaction invocation that replaces
  a valid unexpired record with `null` returns `true`.
- `setPresence(presence)` registers `presence/<uid>.onDisconnect().remove()`
  before writing online presence, and cancels `onDisconnect` when `online` is
  `false` (immediately deleting already-expired offline records). If a server
  connection drops abruptly, the Realtime Database server removes `presence/<uid>`
  automatically.
- `listWaiting`, `claim`, `dequeue`, and `getPresence` compare `expires_at` with
  the injected `Clock`. Stale records are excluded on read and purged through a
  conditional transaction that aborts if a concurrent fresh write replaced the
  expired value.

## Error handling and security boundary

Invalid user ids, TTL durations, and malformed write records fail before I/O
with `400` codes (`INVALID_USER_ID`, `INVALID_QUEUE_TTL`, `INVALID_QUEUE_DATA`,
`INVALID_PRESENCE_DATA`). Corrupt stored records fail with `503`
`INVALID_STORED_DATA`, and unexpected provider failures fail with `503`
`PERSISTENCE_UNAVAILABLE` without leaking raw database payloads or credentials.
F1 deny-all rules in `database.rules.json` remain unchanged until F9.

## Handoff

Carliouz owns server composition:

1. Wire `createRealtimeQueueRepository(getDatabase(firebaseApp), { clock })`
   into `createApp` behind the persistence environment switch alongside F2 and F3.
2. Rerun the M3 Spark route and service suites against the emulator and remove
   the in-memory queue from staging.

Context7 documentation consulted: `/firebase/firebase-admin-node` (SDK `14.6.0`)
for `getDatabase`, `getDatabaseWithUrl`, and `FIREBASE_DATABASE_EMULATOR_HOST`;
`/firebase/firebase-js-sdk` (`v12.12.1`) for `Reference.transaction`,
`Reference.onDisconnect`, and `Database.goOffline` / `goOnline`.
