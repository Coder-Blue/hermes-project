# Firebase security rules (F9)

Owner: iamzyzy (Vy Phan). Branch: `feat/firebase-f9` (base `2d672ae`, after M9).

## Firestore rules (`firestore.rules`)

All direct client writes (`create`, `update`, `delete`) are denied across every
collection (`allow write: if false`). Server repositories use the Firebase Admin
SDK, which bypasses client rules.

| Path                                             | Read rule                                                        | Write rule |
| ------------------------------------------------ | ---------------------------------------------------------------- | ---------- |
| `users/{userId}`                                 | Owner (`request.auth.uid == userId`)                             | `false`    |
| `profiles/{userId}`                              | Owner (`request.auth.uid == userId`)                             | `false`    |
| `spark_sessions/{sparkId}`                       | Participant (`user_a` or `user_b`)                               | `false`    |
| `spark_active_users/{userId}`                    | Owner (`request.auth.uid == userId`)                             | `false`    |
| `spark_decisions/{decisionId}`                   | Decision owner (`resource.data.user_id == request.auth.uid`)     | `false`    |
| `friendships/{friendshipId}`                     | Participant (`user_low` or `user_high`)                          | `false`    |
| `blocks/{blockId}`                               | Blocker (`resource.data.blocker_id == request.auth.uid`)         | `false`    |
| `reports/{reportId}`                             | Reporter (`resource.data.reporter_id == request.auth.uid`)       | `false`    |
| `conversations/{conversationId}`                 | Participant (`user_low` or `user_high`)                          | `false`    |
| `conversations/{conversationId}/messages/{msgId}`| Parent conversation participant                                  | `false`    |
| `conversation_friendships/{lockId}`              | `false` (server lock pointer)                                    | `false`    |
| `rooms/{roomId}` and `.../participants/{uid}`    | Active caller; a participant seat only while that seat is active (`left_at == null`) | `false`|
| `room_memberships/{userId}/rooms/{roomId}`       | Owner (`request.auth.uid == userId`)                             | `false`    |
| `calls/{callId}`                                 | Participant (`caller_id` or `callee_id`)                         | `false`    |
| `active_call_users/{userId}`                     | Owner (`request.auth.uid == userId`)                             | `false`    |
| All other paths                                  | `false`                                                          | `false`    |

Privacy invariants enforced by rules:
- Partner connect decisions in `spark_decisions` cannot be read by the partner.
- Block records in `blocks` cannot be read by `blocked_id`.
- Reports in `reports` cannot be read by `reported_user_id`.
- Left or evicted room participants lose room access immediately, and their
  seat document (including `left_at` and `leave_reason`, for example "blocked")
  cannot be read by remaining participants.

## Realtime Database rules (`database.rules.json`)

- Root `.read` and `.write` default to `false`.
- `presence/$uid`: readable only by the authenticated owner (`auth != null && auth.uid === $uid`), `.write: false`.
- `queue`: `.read: false`, `.write: false` (strictly server-only).

## Verification

Emulator rule coverage (`tests/firebase/firebase.emulator.test.ts` and
`tests/firebase/security-rules.emulator.test.ts`) is recorded in
`docs/verification/firebase-rules-f9.md`.
