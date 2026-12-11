# Firestore Spark session and decision adapters (F5)

Owner: iamzyzy (Vy Phan). Composition handoff: Carliouz (Phuc).
Branch: `feat/firebase-f5`.
Base: `369dd7e`, after merged M1–M4 and F1–F4.

## Storage contract

`createFirestoreSparkRepository(db, options)` and
`createFirestoreDecisionRepository(db)` implement the merged M3/M4
`SparkRepository` and `DecisionRepository` ports without modifying
`src/repositories/spark-repository.ts`, `src/repositories/decision-repository.ts`,
`src/services/*`, `src/routes/*`, `src/domain/*`, `src/app.ts`, or client files.

- `spark_sessions/<sparkId>` stores `user_a`, `user_b`, `date_mode`, `state`,
  `created_at`, `ended_at`, `ended_by`, `end_reason`, and
  `decision_deadline_at`.
  - When `state === "ended"`, `decision_deadline_at` is persisted as
    `new Date(Date.parse(ended_at) + decisionWindowSeconds * 1000).toISOString()`
    (default `decisionWindowSeconds = 900`, matching `DECISION_WINDOW_SECONDS`).
    The default is defined once in `src/domain/decision.ts` and reused by env
    parsing and the adapter; composition must pass the configured value so the
    stored deadline and the service window cannot drift.
  - When `state` is `matched`, `active`, or `cancelled`, `decision_deadline_at`
    is `null`.
- `spark_active_users/<uid>` stores `{ spark_id }` for users currently in a live
  (`matched` or `active`) Spark. Point reads on these lock documents avoid
  composite collection scans while serializing concurrent match creation per user.
- `spark_decisions/dec:<encodeURIComponent(sparkId)>:<encodeURIComponent(userId)>`
  stores `spark_id`, `user_id`, `decision`, and `decided_at`, guaranteeing at
  most one decision document per `(spark, user)`.

Physical Valibot schemas live in `src/schemas/firestore-spark.schema.ts`.
Document encoding, decoding, and ID validation live in
`src/repositories/firebase/spark-documents.ts`.

## Transactional invariants

- `SparkRepository.create` runs inside `db.runTransaction`, reading
  `spark_sessions/<sparkId>`, `spark_active_users/<userA>`,
  `spark_active_users/<userB>`, and any referenced active session documents
  before writing. Duplicate session IDs return `{ ok: false, reason: "ALREADY_EXISTS" }`,
  and any live session on either participant returns
  `{ ok: false, reason: "SPARK_ALREADY_ACTIVE" }`.
- `SparkRepository.save` and `SparkRepository.endActiveBetweenUsers` update the
  session document (including `decision_deadline_at` on `"ended"`) and clear
  matching `spark_active_users/<uid>` pointers in one `db.runTransaction`.
- `DecisionRepository.saveOnce` runs inside `db.runTransaction` on the
  deterministic `(spark, user)` document ID: identical retries return
  `{ ok: true, record: existing }`, and conflicting retries return
  `{ ok: false, existing }` without overwriting the original decision.
- `DecisionRepository.findBySparkAndUser` and `DecisionRepository.listBySparkId`
  execute their reads inside `db.runTransaction`, ordering results by
  `decidedAt` then `userId` without requiring a composite index.

## Error handling and security boundary

Invalid Spark IDs, user IDs, decision window durations, and malformed write
records fail before I/O with `400` codes (`INVALID_SPARK_ID`, `INVALID_USER_ID`,
`INVALID_DECISION_WINDOW`, `INVALID_SPARK_DATA`, `INVALID_DECISION_DATA`).
Corrupt stored records fail with `503` `INVALID_STORED_DATA`, and unexpected
Firestore errors are sanitized through `withFirestoreBoundary` into `503`
`PERSISTENCE_UNAVAILABLE` without leaking provider messages or document payloads.
Partner decisions remain private at the service boundary.

## Handoff

Carliouz owns server composition:

1. Wire `createFirestoreSparkRepository(firestore, { decisionWindowSeconds })`
   and `createFirestoreDecisionRepository(firestore)` into `createApp` behind
   the persistence switch alongside F2–F4 and F6.
2. Run M4 concurrency tests against the emulator to confirm mutual `accept`
   creates one friendship and one conversation under concurrent submissions.

Context7 documentation consulted: `/firebase/firebase-admin-node` (SDK `14.6.0`)
for `Firestore.runTransaction` read-before-write transaction semantics and
`getFirestore(app, databaseId)` named database isolation.
