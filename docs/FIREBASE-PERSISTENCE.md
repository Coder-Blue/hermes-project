# Firestore user and profile adapters (F3)

Owner: iamzyzy (Vy Phan). Composition handoff: Carliouz (Phuc).
Branch: `feat/firebase-f3`, rebased onto current `main` after F2 merged.
Base: `c246c60`, after merged M1, M2, context/schema extraction, and F2.

## Storage contract

`createFirestoreUserRepository(db)` implements the merged `UserRepository`.
`createFirestoreProfileRepository(db)` implements `ProfileRepository`.
Both take an explicit server-side Admin `Firestore` client; neither initializes
credentials, reads process environment, or changes app composition.

- `users/<uid>` stores `email`, `phone_number`, `sign_in_provider`,
  `display_name`, private `birth_date`, `is_suspended`, `created_at`, and
  `updated_at`.
- `profiles/<uid>` stores profile fields and explicit `date_mode` settings.
  Nested field names are `matchable_fields` and `age_range`. Enum values retain
  the domain's published strings. No birth date or compatibility score is stored.
- Identity comes from the document key, never an embedded client/stored user id.
  IDs are validated as one nonempty, non-reserved segment of at most 128 units.

The physical document schemas live in `src/schemas/firestore.schema.ts`.
They reuse the shared date/display-name schemas and domain constants/range rule.
Profile semantics reuse `PatchProfileBodySchema` to reject unsafe URLs, tags,
and invalid preferences rather than maintain a second set of route constraints.
Every read validates stored data and maps only known fields into domain types.
Unknown private fields and forged identity/score fields are not projected.

## Atomic birth-date rule

User `save` reads the existing document and writes inside one `runTransaction`.
An existing non-null date cannot be changed or cleared. A conflict returns
`{ ok: false, reason: "BIRTH_DATE_IMMUTABLE" }` and leaves the entire stored
record untouched, as required by the merged M1 port. A same-date retry may
update mutable fields. A first date may replace null. Canonical parsed dates
are compared so shared schema normalization cannot invent a different value.

Profile `save` persists the complete domain profile. Services remain responsible
for partial-patch orchestration, authorization, suspension, and age verification.
F3 does not invent matching preferences or change any of those rules.

## Reads, indexes, and errors

Batch reads deduplicate and validate all ids before I/O, use one `getAll` call,
preserve input ordering, and omit missing records. Empty lists do no I/O.
Single reads use the same validated boundary.

No composite index is needed: these adapters use document point reads,
`getAll`, and a document transaction, without filtered/sorted collection queries.
`firestore.indexes.json` is intentionally unchanged. Add only indexes required
by future query patterns, with their own acceptance evidence.

Invalid ids/data produce safe 400 codes. Corrupt stored records produce
`INVALID_STORED_DATA`; provider failures produce `PERSISTENCE_UNAVAILABLE`, both
503. Raw provider errors, record contents, preferences, and dates are not logged
or attached as an error cause. Default F1 deny-all rules remain unchanged;
feature-specific direct-read grants are F9 work.

## Tests

`tests/firebase/firestore-repositories.emulator.test.ts` runs both existing
repository contract suites against the actual SDK, plus concurrency, batched
read, corruption, and M1/M2 HTTP persistence tests. Tests use an isolated named
emulator database `f3-tests`, cleared before each test; default-database F1
security-rule fixtures are separate. It contains fake data only and is reached
only through loopback. This suite verifies server adapters, not production or
named-database security rules. No real database is cleared or queried.

The SDK's normal gRPC transport is used for emulator I/O. An initial explicit
REST preference incorrectly attempted ADC discovery and failed; removing that
test-only preference restored credential-free emulator operation. No production
credential was supplied to make tests pass. App and Firestore clients are disposed.

Unit tests cover unsafe paths, empty batches, error redaction, the stored field
contract, shared semantic schemas, and privacy-safe projection. No module mocks,
unsafe casts, relaxed assertions, or reduced coverage thresholds were added.
Evidence: `docs/verification/firebase-persistence-f3.md`.

## Handoff and stopping point

Carliouz must select the prepared adapters in the server composition:

1. Select `createFirebaseTokenVerifier(getAuth(firebaseApp))` according to the
   validated Firebase mode, and remove development authentication from staging.
2. Add/validate `PERSISTENCE=firestore`, get the Admin Firestore client, and pass
   both repository adapters through the existing `createApp` dependencies.
3. Keep the app/domain/routes provider-neutral and own client/app shutdown.
4. Rerun M1/M2 request suites and the staging smoke flow with the selected adapters.

The adapter factories and injection tests work; default startup does not yet
select them automatically. F3 stops at this composition handoff. F4 additionally
needs the M3 queue/presence ports and contract suite. No M3 implementation,
public API hosting, remote merge, push, PR edit, or staging deployment was done.
F3 is a milestone label, not GitHub issue number 3; do not infer `Closes #3`.

Context7 documentation consulted: `/firebase/firebase-admin-node` for
`getAll`, `runTransaction`, and Firestore exports; SDK 14.6.0 with Firestore
9.4.1. `/open-circle/valibot/v1.6.0` for `safeParse` and `isoTimestamp`.
