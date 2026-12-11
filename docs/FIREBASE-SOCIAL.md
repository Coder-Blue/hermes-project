# Firestore friendship, block, and social adapters (F6)

Owner: iamzyzy (Vy Phan). Composition handoff: Carliouz (Phuc).
Branch: `feat/firebase-f6`.
Base: `369dd7e`, after merged M1–M4 and F1–F4.

## Storage contract

F6 implements the merged M4 social repository ports (`FriendshipRepository`,
`BlockRepository`, `ConversationRepository`, and `ReportRepository`) plus
cross-collection atomic transactions (`createFirestoreSocialTransactions`) without
modifying `src/repositories/*-repository.ts`, `src/services/*`, `src/routes/*`,
`src/domain/*`, `src/app.ts`, or client files.

- `friendships/fr:<userLow>:<userHigh>` stores canonical `user_low`,
  `user_high`, `created_at`, and `removed_at` (`null` while active).
- `blocks/blk:<blockerId>:<blockedId>` stores `blocker_id`, `blocked_id`, and
  `created_at`. `isBlocked(userA, userB)` checks both directions in one
  `db.getAll` batch read.
- `conversations/<conversationId>` stores `friendship_id`, `user_low`,
  `user_high`, `created_at`, and `last_message_at`.
- `conversation_friendships/convlock:<friendshipId>` stores `{ conversation_id }`
  so `createIfAbsent` and `findByFriendshipId` enforce one conversation per
  friendship via `O(1)` point reads.
- `reports/<reportId>` stores `reporter_id`, `reported_user_id`, `spark_id`,
  `category`, `description`, `status`, and `created_at`.

Physical Valibot schemas live in `src/schemas/firestore-social.schema.ts`.
Document ID prefixes (`fr:`, `blk:`, `convlock:`) prevent valid user IDs from
synthesizing Firestore reserved `__.*__` keys.

## Transactional invariants

- `createFirestoreSocialTransactions(db).createFriendshipAndConversation` runs in
  one `db.runTransaction`: it reads both block directions (`blk:low:high`,
  `blk:high:low`), `friendships/fr:low:high`, `conversations/<id>`, and
  `conversation_friendships/convlock:<pairId>` before any write. If either
  direction is blocked, it returns `{ ok: false, reason: "PAIR_BLOCKED" }` with
  zero writes; otherwise it atomically writes both friendship and conversation.
- `createFirestoreSocialTransactions(db).blockAndRemoveFriendship` runs in one
  `db.runTransaction`: it reads `blocks/blk:<blocker>:<blocked>` and
  `friendships/fr:<low>:<high>` before any write, writes the block idempotently
  (preserving the original `created_at` on double block), and sets `removed_at`
  on any active friendship, returning `removedFriendship` so the service layer
  still emits `friend.removed`.
- All four standalone port adapters also run mutations inside `db.runTransaction`
  for drop-in compatibility with existing `SocialService` and M4 routes.

## Error handling and security boundary

Self-pairs, invalid IDs, and malformed write inputs fail before I/O with `400`
(`INVALID_USER_ID`, `CANNOT_FRIEND_SELF`, `CANNOT_BLOCK_SELF`,
`INVALID_CONVERSATION_ID`, `INVALID_REPORT_ID`, `INVALID_*_DATA`).
Corrupt records fail with `503` `INVALID_STORED_DATA`, and provider faults map
through `withFirestoreBoundary` to `503` `PERSISTENCE_UNAVAILABLE`.

## Handoff

Carliouz owns server composition:

1. Wire `createFirestoreFriendshipRepository`, `createFirestoreBlockRepository`,
   `createFirestoreConversationRepository`, `createFirestoreReportRepository`,
   and `createFirestoreSocialTransactions` behind the persistence switch.
2. Run M4 block, friendship, and report tests against the emulator and verify
   `friend.removed` still fires on block.

Context7 documentation consulted: `/firebase/firebase-admin-node` (SDK `14.6.0`)
for `Firestore.runTransaction` read-before-write semantics and `Firestore.getAll`.
