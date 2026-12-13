# Firestore rooms, direct calls, and LiveKit SFU signer (F8)

Owner: iamzyzy (Vy Phan). Branch: `feat/firebase-f8` (base `bb94a99`, after M8).

## Storage contract

F8 implements `RoomRepository`, `CallRepository`, cross-collection session
block eviction (`session-block-transactions.ts`), and the LiveKit Cloud SFU
controller (`src/realtime/livekit.ts`).

- `rooms/<roomId>` and `rooms/<roomId>/participants/<userId>` store durable room
  metadata and participant seats. `create` clamps `max_participants` to `[3..5]`,
  `joinParticipant` enforces the five-person cap inside `db.runTransaction`, and
  `leaveParticipant` / `endRoom` update ownership and state atomically.
- `calls/<callId>` and `active_call_users/<userId>` store direct calls and
  single-active-call locks (`CALLER_BUSY`, `CALLEE_BUSY`, `ALREADY_EXISTS`).
  `firestore.indexes.json` adds the `(state, ring_deadline_at, __name__)` index
  for `calls`.
- `session-block-transactions.ts` executes block persistence together with
  active room eviction and active call termination inside Firestore transactions.

## LiveKit SFU and Hono integration

`loadLiveKitConfig(envSource)` validates `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and
`LIVEKIT_API_SECRET`. When configured in `createRealtimeServerApp(deps)`,
`createLiveKitController` becomes the `SfuTokenIssuer` (`verifiable: true`) and
receives `room.participant.left` and `room.ended` domain events via
`publishDomainEvent`:

- Signs least-privilege room-scoped JWTs (`canPublishSources: [CAMERA, MICROPHONE]`,
  no `roomAdmin`/`roomRecord`/`agent`) with `RoomConfiguration` (`maxParticipants: 5`)
  and bounded TTL `[30..300]` seconds before calling `RoomServiceClient.createRoom`.
- Rejects tokens that expire during provider calls and fails closed (`503`) if
  LiveKit returns an unsafe `maxParticipants` or room name mismatch.
- Revokes cached participant tokens (`revokeTokenTs`) and deletes ended rooms
  only after all unique participant revocations succeed.

## Verification

Full gate and emulator evidence is recorded in
`docs/verification/firebase-sessions-f8.md`.

## Composition handoff

The adapters and the LiveKit controller are implemented and tested, but the
default runtime still selects in-memory rooms/calls and the development SFU
issuer. Switching `createFirestoreRoomRepository`, `createFirestoreCallRepository`,
and `createFirestoreSessionTransactions` into composition, and emitting
`room.participant.left`/`call.ended` from `blockAndEvictSessions`, is the next
integration step. LiveKit is selected automatically when all three `LIVEKIT_*`
variables are set.
