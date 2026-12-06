# ADR 0003: Firebase data platform

- Status: Accepted
- Date: 2026-12-07

## Context

Hermes needs identity, durable social state, a matchmaking queue, presence, and
avatar storage. The team wants a managed platform with a short path from local
development to production, and the first release serves a single Windows client
against one Hono API.

The product also handles live video between strangers. Data design and security
rules therefore carry privacy and safety weight, not only convenience.

## Decision

Use Firebase as the primary data platform:

- **Firebase Auth** for phone and email identity, including OTP challenges.
- **Cloud Firestore** for durable records: users, profiles, sessions, Spark
  sessions, connect decisions, friendships, blocks, conversations, messages,
  and reports.
- **Realtime Database** for ephemeral queue entries, presence leases, and
  short-lived signaling metadata.
- **Cloud Storage** for avatars and other explicitly uploaded profile assets.
- **App Check** on client-facing Firebase services.
- **Firebase Admin SDK** on the Hono server for privileged reads and writes.
- **Firebase Emulator Suite** for local development and security-rule tests.

The server remains the source of truth for queue, Spark, reveal, connect,
friendship, block, and message transitions. The Windows client does not receive
a service account.

## Data placement

| Concern                    | Store                   | Reason                              |
| -------------------------- | ----------------------- | ----------------------------------- |
| identity                   | Firebase Auth           | managed phone and email flows       |
| profile, friendship, block | Firestore               | durable, queryable, transactional   |
| Spark state and decisions  | Firestore               | durable transitions and audit trail |
| messages                   | Firestore subcollection | pagination and ordering             |
| queue and presence         | Realtime Database       | low-latency ephemeral state         |
| avatars                    | Cloud Storage           | binary asset storage                |

Firestore documents stay small. Messages are a subcollection, not an unbounded
array on a conversation document. Friendship and connect transitions use a
transaction with a deterministic document id so a retry cannot create a second
friendship.

## Security rules

- Deny direct client writes by default.
- Allow only the narrow reads the client needs, scoped to the authenticated
  user.
- Enforce App Check on client-facing services.
- Validate ownership on the server as well. A rule mistake must not become an
  authorization bypass.
- Keep `firestore.rules`, `database.rules.json`, and their emulator tests in
  the repository when the first data slice lands.
- Never log message bodies, tokens, SDP, ICE candidates, or media.

## Consequences

- Firebase reduces operational work for auth, database, and file storage.
- Firestore has query, index, and hot-document constraints. The schema and
  access patterns must be designed before writing features.
- Realtime Database is a second model and a second rules surface. Keep it
  limited to ephemeral state.
- Vendor lock-in is real. Repositories isolate Firebase so the domain and
  services do not depend on it.
- Emulator coverage becomes part of the local gate when rules are added.
- Cost grows with reads, writes, listeners, and storage. Avoid polling and
  unbounded listeners.

## Alternatives considered

- **PostgreSQL and Redis:** stronger relational modeling and queue primitives,
  but more operational work and a slower first release.
- **Supabase:** a closer SQL model, but the team selected Firebase.
- **Custom auth and database:** maximum control, too much undifferentiated work
  for the first release.

## Follow-ups

- Add `firebase.json`, `firestore.rules`, `firestore.indexes.json`, and
  `database.rules.json` with the first data slice.
- Add emulator-backed rule tests to the local gate.
- Record the final collection and path layout in `CODEBASE.md`.
- Review retention for reports and blocked-pair metadata before launch.
