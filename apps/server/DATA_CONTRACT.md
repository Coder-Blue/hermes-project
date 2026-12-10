# Firebase data contract

This contract covers the server data layer only. Callers resolve the actor from
a verified Firebase token; they never forward a client-supplied actor id.
Repositories enforce stored account eligibility, membership, blocks, uniqueness,
and transaction invariants. HTTP routes, WebSocket fan-out, SFU control, and
Windows UI remain integration responsibilities.

## Stores and identity

- Firebase Auth owns passwords, email/phone verification, and refresh tokens.
- Firestore owns users, device sessions, profiles and private date settings,
  Sparks, decisions, friendships, conversations/messages, calls, rooms, blocks,
  reports, and operation receipts.
- Firestore also stores authoritative queue intents/generations; matching claims
  and cancellation serialize there with Spark creation.
- Realtime Database contains leased queue mirrors, connection presence, typing,
  and safety invalidation metadata only. It never contains durable messages,
  private preferences, decisions, SDP, ICE, or credentials.
- Storage contains explicitly uploaded avatar bytes only. Live Storage is
  optional; this change uses its emulator until a bucket is configured.

Identifiers are validated before use in document or Realtime Database paths.
Pair ids are SHA-256 hashes of a canonical JSON pair, not ambiguous concatenation.
Request ids are UUIDs. Mutation receipts indicate whether an operation replayed;
callers publish transition events only for `changed && !replayed` receipts.
Transport stop effects must also be applied on a replay. Receipts have a seven-day
retry horizon and are not current resource snapshots.

## Account and profiles

An account is registered from a verified Auth identity. An explicit 18+ age gate
is required before social actions. Account documents keep eligibility, safety
revision, cooldown, and authoritative active Spark/room/call pointers. Device
sessions record expiry, revocation and a hash of a random device secret; Firebase
refresh tokens are not stored. Requests verify the token and device secret. New
device issuance requires recent reauthentication after the revocation watermark.
Revoking one device session is enforced by the API checking its session record;
revoking all sessions also revokes Firebase refresh tokens.

Basic profile fields are separate from private date settings. Date settings are
off by default. Only explicitly matchable fields are returned to the matching
service. Date fields are never copied into public profile results or logs.

## Transactions and time

Factories receive an injected millisecond clock. Durable new records use
explicit `_ms` fields; existing profile timestamps remain Firestore timestamps
and are converted to milliseconds by the profile repository. Expiry is checked
when reading or mutating; TTL cleanup is never a security mechanism.

An idempotency receipt binds actor, request UUID, operation kind, and payload
fingerprint. Reusing a key with a different operation or payload fails. Mutation
and receipt commit in the same Firestore transaction.

Spark creation locks both users and rejects blocked, ineligible, cooling-down,
busy, or immediately repeated pairs. Connect decisions are private documents.
Only a mutual accept in the decision window creates a friendship and direct
conversation, atomically and with deterministic ids. The one-sided result is
the same pending result regardless of the other person's private decision.

Messages are subcollections. History and lists use bounded cursor pagination
with a document-id tie breaker. Every message operation rechecks current access.
Delivery/read markers are monotonic and reference actual visible messages.

Rooms use an authoritative bounded member list (maximum five) plus durable
membership records. They start in `created`, become `active` at three members,
and return to waiting (`created`) below three; this implements TARGET's
three-person minimum without inventing participants. Only the owner may end a
room. A client never supplies the member list.

Direct-call records are authorized by current friendship and block state.
They store invitations/state only, not media or signaling payloads.

## Blocking and cross-store consistency

A Firestore block transaction deactivates friendship, clears conversation
indexes, ends the pair's Spark/call, evicts the target from a shared room, and
increments both users' safety revisions. Social operations read the block and
authoritative users in their own transactions, so they serialize with blocking.

Firestore and Realtime Database have no shared transaction. The block request attempts Realtime Database invalidation before returning.
Failure returns durable stop effects with `realtimeCleanupPending: true`; the
API still stops transports immediately and an internal job retries cleanup. Queue and
presence leases carry the Firestore safety revision; stale entries are rejected
even if cleanup failed or a concurrent write arrived after cleanup. Cleanup is
version conditional and cannot remove newer leases or regress safety markers. A retry with
the same request id repeats cross-store cleanup. Block completion returns the
affected resource ids so the API can synchronously stop signaling/SFU access.
The API must await these transport effects before responding; storing a block
cannot by itself stop an already established peer-to-peer media connection.

Unblocking removes only that actor's block and never restores friendship,
sessions, room membership, or old queue leases. Account suspension uses the
same durable invalidation approach. Moderation changes require an Auth
moderator claim. Minor reports receive high priority; moderation policy and
age-evidence verification are release requirements owned by the product/API.

## Privacy and deployment

Rules deny all direct client access; Admin SDK access requires scoped IAM and
server authorization. Avatar reads pass through authorized server methods.
No report uploads media. No recording, screenshots, public decision feed, or
compatibility scores are stored. Storage uploads validate size, content type,
and actual image signature and use create-only object writes.

Composite indexes live in this server directory. Deploying rules/indexes,
enabling TTL, backup schedules, retention durations, and App Check enforcement
are operator actions; none are silently applied to the user's cloud project.
Operation receipts include TTL timestamps. Accounts and reports are never
automatically deleted without an agreed retention policy.

Operator-only recovery of interrupted Auth revocation requires stopping/draining
the original workers first. See FIREBASE_OPERATIONS.md; do not reset processing
effects while an old provider call may still complete.
