# Data model and state machines

Firestore owns durable records, Realtime Database owns queue and presence,
Firebase Auth owns identity, and Cloud Storage owns avatars. See
`docs/adr/0003-firebase-data-platform.md`.

## Firestore collections

| Collection        | Key fields                                                            |
| ----------------- | --------------------------------------------------------------------- |
| `users`           | id, phone or email hash, age_verified_at, status, created_at          |
| `profiles`        | user_id, display_name, bio, avatar_key, languages, interests, date_mode_enabled, matchable_fields, date_preferences |
| `sessions`        | id, user_id, refresh_hash, device, expires_at, revoked_at             |
| `spark_sessions`  | id, user_a, user_b, state, started_at, ended_at                       |
| `spark_decisions` | spark_id, user_id, decision, decided_at                               |
| `rooms`           | id, owner_id, state, max_participants, created_at, ended_at           |
| `room_participants` | room_id, user_id, joined_at, left_at, role                          |
| `calls`           | id, caller_id, callee_id, state, created_at, ring_expires_at, accepted_at, ended_at, ended_by, end_reason |
| `friendships`     | id, user_low, user_high, created_at, removed_at                       |
| `blocks`          | blocker_id, blocked_id, created_at                                    |
| `conversations`   | id, friendship_id, last_message_at                                    |
| `messages`        | id, conversation_id, sender_id, body, sent_at, delivered_at, read_at  |
| `reports`         | id, reporter_id, reported_id, spark_id, category, description, status |

Use canonical friendship ids and transactional creation, keep messages in a
subcollection with a stable ordering field, and add composite indexes for real
queries; never scan a collection in application code.

Realtime Database paths are limited to queue entries, presence leases, and
short-lived signaling metadata. Durable history never lives there.

Date mode keeps its opt-in flag, matchable field list, and explicit preferences
on the profile. The matcher reads only those fields. It never infers a trait or
writes a private score to a public document.

Rooms and room participants are durable records. The server enforces the
five-person cap and removes a blocked participant in the same transaction or
realtime action that records the block.

## Spark

```text
queued -> matched -> active -> ended
any state -> cancelled
```

Rules:

- `matched` requires two eligible users.
- `active` starts when both clients are in the session; media and side chat are
  live immediately.
- Either user can mute, turn off camera, or leave during `active`.
- `ended` is terminal and records who ended and why.
- A reconnect may resume `active` inside the grace window; it may not resume
  `ended`.

## Connect decision

```text
pending -> accepted
        -> declined
        -> expired
```

A decision is private. The service publishes a friendship event only when both
decisions are `accepted` and the friendship insert succeeds.

## Room

```text
created -> active -> ended
participant: invited -> joined -> left
```

Rules:

- `active` requires at least three participants.
- The server rejects a sixth participant with `ROOM_FULL`.
- A block removes the blocked participant immediately and records the action.
- `ended` is terminal and closes the media session and side chat.
- Owner leave transfers ownership to the earliest-joined active member, or ends
  the room if empty.
- A reconnect may rejoin an `active` room inside the grace window.

## Date mode match

```text
idle -> searching -> matched -> active -> ended
                 -> cancelled
```

A date match is still a one-to-one Spark. The server filters the queue by the
user's explicit preferences, scores only the fields the user marked as
matchable, and never sends a rejection reason to the other person.

## Direct call

```text
ringing -> accepted -> ended
        -> declined
        -> missed
ringing -> ended (caller cancels)
active  -> ended (block or unfriend)
```

Rules:

- One ringing or accepted call per user; another invite is `CALLER_BUSY` or
  `CALLEE_BUSY`.
- `acceptCall` rechecks block and friendship; an expired invite is `CALL_MISSED`.
- A scheduled sweep moves an expired ring to `missed` and publishes
  `call.missed`.
- A block, unfriend, or either participant ends it with a recorded reason.
- A media signal is authorized only while the call is `accepted`.
