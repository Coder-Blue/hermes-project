# Firebase API integration

This document is for the API and realtime owners. There are no new HTTP routes
and no client changes in this data-layer change.

## Composition and ownership

```typescript
import { createFirebaseClients } from "./repositories/firebase/clients.js";
import { createFirebaseData } from "./repositories/firebase-data.js";

const clients = await createFirebaseClients();
const data = createFirebaseData(clients, Date.now);
```

Construct once per server process and inject `data` into application services.
Configure environment variables before construction and keep them fixed. Drain
requests and background work before `await clients.close()` at shutdown. Do not
close clients per request, or use them after close. Duplicate app names fail.

All actor ids below must come from verified server authentication, not request
params, JSON, a WebSocket frame, or a caller-selected device id.

## Authentication and device credentials

For initial registration/age check, use `accounts.verifyToken(idToken)` and
`accounts.register(uid, requestId)` / `completeAgeGate(uid, birthDate, requestId)`.
The Auth user must have verified email or phone identity. Birth dates are private
and the age gate is a declared-age check, not proof of identity or documentary
age verification. Suspected-minor review remains a release requirement.

After the age gate, issue a device credential with:

```typescript
const device = await data.accounts.issueSession(idToken, deviceName, requestId);
```

This requires recent Firebase reauthentication (five minutes), and authentication
after the most recent device revocation. Return the device id and its secret only
over TLS. Store the secret in Windows secure credential storage. Never log it.
Firestore stores only its SHA-256 hash; session lists expose neither secret nor
hash. A replayed issuance returns `secret: null`; if the original response was
lost, reauthenticate and issue with a new request id. At most twenty unexpired,
unrevoked device sessions exist per account version.

Every normal HTTP request and WebSocket connection must authenticate with:

```typescript
const actorId = await data.accounts.authenticate(idToken, sessionId, sessionSecret);
```

Checking only `verifyToken` or trusting a client-selected `sessionId` bypasses
single-device revocation. The public account facade deliberately does not expose
raw `createSession`. The lower-level device-session module is a privileged adapter
requiring a verified authentication timestamp; do not expose it in routes.

Revalidate device/session/account state for privileged WebSocket actions and
when restoring a connection. Session secrets do not replace Firebase token
verification. `revokeSession` revokes one owned device; `revokeAllSessions` advances
a durable version and revokes Firebase refresh tokens with a durable effect.
See the stopped-worker recovery procedure in FIREBASE_OPERATIONS.md.

## Methods

| Data area | Principal methods |
| --- | --- |
| accounts | verifyToken, register, completeAgeGate, issueSession, authenticate, listSessions, revokeSession, revokeAllSessions |
| profiles | get, save (own basic profile only, using authenticated uid) |
| visibleProfiles | read(viewerId, ownerId): self, friend, current Spark or room peer |
| dateSettings | save, getOwn, forMatching (trusted matcher only) |
| realtime | enqueue, cancelQueue, candidates, heartbeat, disconnect, presence, typing, readTyping |
| sparks | create, get, end, decide, listFriends, removeFriend |
| matchingHistory | listOwnExits, extendCooldown |
| chat | send, history, receipt, listConversations |
| calls | invite, get, respond, end |
| rooms | create, get, join, leave, end |
| safety | block, unblock, listOwnBlocks; retryPendingCleanup for internal jobs |
| reports | create, listOwn |
| moderation | setStatus, listReports, reviewReport; retryPendingCleanup for internal jobs |
| avatars | upload, read, remove |
| appAttestation | verify(token, serverConfiguredAllowedAppIds) |

Use `crypto.randomUUID()` for mutation request ids. Receipts contain `id`,
`outcome`, `changed`, and `replayed`. Reusing a request id with a different payload
or operation fails. Publish transition events only when `changed && !replayed`;
a receipt is an operation result, not a fresh snapshot of current resource state.
A user can remove a friendship after its original creation receipt was recorded.

Private Connect writes are never published. Only `decide` with `outcome ===
"connected"` and a new change may produce the mutual friendship event. A one-sided
accept, decline, or pending choice produces no event revealing the other choice.
Submitting an already-consumed decision cannot restore a removed friendship.

## Queue and matching

1. `realtime.enqueue(uid, "spark" | "date", queueRequestId)` writes authoritative
   Firestore intent and a thirty-second Realtime Database mirror.
2. Read `realtime.candidates(uid, mode, limit, afterKey?)`. The result is
   `{ items, nextCursor }`; iterate pages if filtered entries fill a page.
3. Apply pure matching policy, including Date preferences, in the service/domain.
   `dateSettings.forMatching(a,b)` is internal-only and returns only opt-in data.
   Never send its private preferences or a compatibility score to clients.
4. Call `sparks.create(a,b,requestId,{firstRequestId,secondRequestId,mode})` with
   the two current queue request ids. It checks and consumes both intents in the
   same transaction that creates the Spark and locks both users.
5. Stop/refresh queue mirrors as appropriate; stale mirrors cannot create a match.

Cancellation checks the original queue request id, so an old cancel cannot erase
a new entry. A completed cancellation wins over a later matcher transaction.
If matching committed first, `cancelQueue` returns `outcome: "matched"` and
`matchedSparkId`; the service must immediately call `sparks.end` and stop that
transport in the same cancel request instead of reporting a plain queue cancel.

Expired Sparks and unanswered call invites are reconciled before queue and
room entry and when retrieving their state. Spark expiry opens the decision
window at the actual expiry time, not at a later cleanup time. A Spark is sixty
seconds and the decision window sixty seconds in this data contract; the API
must use these deadlines rather than inventing a second client timer.

Exit facts are recorded once when a user ends a Spark. The domain decides what
counts as repeated immediate leaving, then calls `matchingHistory.extendCooldown`.
Cooldown can only increase, is capped at one day per extension, and affects queue
entry/matching rather than existing chat. The repository does not invent a public
rejection reason or a moderation policy.

## Chat, rooms and calls

`ChatChannel` is `{ kind: "spark" | "direct" | "room", id }`. Spark side chat
requires an active, unexpired Spark; direct chat requires current friendship;
room chat requires current membership. All operations recheck eligibility and
blocks. Bodies are text, maximum 2,000 UTF-16 code units; render them as text.

History and lists accept `{ limit: 1..100, cursor? }` and return
`{ items, nextCursor }`. Cursors are scoped to the query and have a document-id
tie breaker. Receipt methods accept an actual visible message id and never move
read/delivery markers backwards.

A room starts with its creator, waits below three members, becomes active at
three, and rejects a sixth. A leave below three returns to waiting. Membership
and owner transfer are server-owned. Room encounter proofs authorize reports
only for people who actually shared membership, including after a block/leave.
The service/SFU must not treat a waiting room as an active three-person call.

Direct call invites expire after thirty seconds. Only the callee can accept or
decline. Current friendship is checked on invitation, acceptance and reads.
Removing a friendship ends a pair call and returns `effects.call_ids` for
transport shutdown.

## Blocking, moderation and transport effects

`block` commits durable denial and returns affected Spark/call/room ids. Always
apply those stop/eviction effects before responding to the user, including on
replayed requests. If `realtimeCleanupPending` is true, Firestore denial is
already authoritative; still stop transports now and retry cleanup separately.
Internal jobs can call `safety.retryPendingCleanup(1..100)` and the analogous
moderation method. Pending cleanup is durable and version conditional; an old
retry cannot erase a newer queue/presence lease.

The data layer cannot close WebRTC peer connections or revoke an SFU token by
itself. The realtime owner must stop signaling, notify connected clients, revoke
room access and await provider disconnect effects in the same request path.
Do not publish a room-wide private rejection or a one-sided Connect choice.

Moderator methods require a current Auth custom claim `moderator: true`.
Minor reports have high priority. Automatic suspension thresholds and how age
suspicions are resolved require a product/moderation policy, not a database guess.
Restoring account status does not restore old device credentials or memberships.

## Avatars and App Check

`avatars.upload(uid, bytes, contentType, requestId)` accepts PNG/JPEG up to 2 MiB,
decodes at most 16,777,216 pixels, re-encodes to a maximum 512-pixel PNG and strips
metadata. Object writes are create-only. Reads are authorized server downloads;
there are no public download tokens or long-lived signed URLs. Removal clears
the current profile reference; old/private orphan objects require retention
cleanup after checking current references (see operations guide).

Storage is tested locally only until the owner configures a live bucket. App
Check verification is provided, but API/client owners must choose and configure
a Windows provider and a fixed app-id allowlist. Never accept that allowlist from
the request. The data adapter does not silently disable enforcement in production.

## Errors and release gates

Map `FirebaseRepositoryError.code` to stable HTTP/WebSocket errors and expose only
its safe Vietnamese message. Never serialize SDK errors, credentials, tokens,
private preferences, message bodies, SDP or ICE into logs. Apply rate limits for
auth, queue, decisions, messages, reports and avatar uploads in the API layer.

Live release requires API authorization/request-level tests, transport stop
integration, age/suspected-minor policy, App Check/provider setup, deployed rules
and indexes, and an agreed retention/backup policy. Passing data-layer emulator
tests alone does not prove those integrations are complete.
