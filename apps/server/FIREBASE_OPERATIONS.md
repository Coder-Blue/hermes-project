# Firebase operations

## Configuration and credentials

The team project is `hermes-project-209b6`. `.env.production.example` contains only
public resource identifiers. The ignored `.env.production` references a private
service-account file outside this repository. Use workload/service identity on
hosted infrastructure; use scoped IAM and keep credentials out of the Windows app.
Do not commit, paste, or log private key JSON or device-session secrets.

`FIREBASE_MODE=production` selects real services, including development projects.
Unset all Firebase emulator host variables and `STORAGE_EMULATOR_HOST` in this
mode. `.env` is not automatically loaded; export variables or use Node's
`--env-file`. Importing repositories does not connect the Hono app automatically.

## Cloud services

Firestore Standard and Realtime Database reads have been verified on the real
project. All write/scenario tests use the demo emulators. Real Auth providers,
App Check, Storage writes and backup recovery have not been exercised here.

Enable the team's chosen email/phone providers in Firebase Authentication for
real sign-in testing. The API owner must implement challenge/reauthentication
flows. Phone verification can have provider costs; it is not enabled by code.

The owner chose Storage emulator for now. Do not upgrade billing automatically.
When a live bucket is approved, enable Cloud Storage and set
`FIREBASE_STORAGE_BUCKET` to the exact bucket name without `gs://`. Current Firebase
Storage requires the Blaze plan; review costs and alerts with the project owner.
See https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024.

App Check is not automatically enabled. Configure a suitable Windows/custom
attestation provider, use a fixed server app allowlist, and enforce it in API
handlers before release. No bypass/provider has been invented in this change.

## Rules and indexes

`firestore.rules`, `database.rules.json` and `storage.rules` deny all direct client
access. Admin SDK requests use IAM and bypass these rules. The API must resolve
identity, check the device credential, and use the authorized repository methods.

`firestore.indexes.json` covers active device sessions, own reports, own blocks,
and the moderator pending/priority queue. Parent-scoped lists use single-field
indexes and an implicit matching document-id tie breaker. Emulator success does
not prove that these indexes are deployed or ready on the real project.

After review and approval, an operator can run from `apps/server`:

```bash
pnpm exec firebase deploy --project hermes-project-209b6 --only firestore:rules,firestore:indexes,database
```

Deploy Storage rules only after live Storage is approved/configured:

```bash
pnpm exec firebase deploy --project hermes-project-209b6 --only storage
```

These commands were not run in this change. Confirm the intended project and
wait for composite indexes to finish building before enabling dependent routes.

## Idempotency and cleanup

Operation receipts have an `expires_at` Firestore timestamp seven days after the
operation. Clients must bound retries to that retention horizon. TTL is optional
physical cleanup, never access control; lease/session expiry is checked in code.
Do not enable receipt TTL until retry policy is agreed and pending provider effects
can be recovered. The operator recovery method can reconstruct a missing original
revocation receipt after the original worker has been stopped.

Pending `safety_effects` and `moderation_effects` must be retried by a backend job
with the adapters' `retryPendingCleanup` method. These jobs only remove older
Realtime Database leases; they are safe to retry and do not record media. Always
apply the returned transport stop effects immediately in the original API request,
even when ephemeral cleanup is pending.

Avatar objects are private and immutable per upload request. A failed Firestore
finalization can leave an unreferenced object; replaced/removed avatars are also
retained privately. Before live Storage, agree retention and a cleanup job that
checks both current profile references and in-flight requests before deleting old
objects. Do not delete an object merely because an upload request failed.

Agree retention for reports, blocked-pair/encounter metadata, messages and account
data before release. This change never silently deletes that durable history.
Configure backups/PITR appropriate to the approved plan and test a restore in a
separate project before relying on it. No live backup/restore has been run here.

## Recover an interrupted global session revocation

Global revocation first invalidates device versions in Firestore, then claims a
provider effect before calling Firebase Auth. Concurrent/stale retries cannot
repeat a completed provider call and revoke newer sessions. A `processing` effect
is deliberately fail-closed: new device issuance stays blocked until recovery.

If a worker crashed while processing:

1. Stop and drain **all original API/revocation workers for that account**. Ensure
   their original Firebase Auth calls can no longer finish later. Do not reset a
   processing flag while its original worker/request may still be running.
2. Inspect the pending user/effect ids with operator access. Keep the original
   user id and request UUID; never collect tokens or private keys in logs.
3. From a separate maintenance process, use the current moderator identity to call
   `accounts.recoverSessionRevocation(moderatorUid, userUid, originalRequestId,
   recoveryRequestId)`. The moderator claim is checked through Firebase Auth.
4. Confirm the effect is `completed` and `users.session_revocation_id` is null,
   then resume workers. The user must freshly reauthenticate and issue a new
   device credential.

Do not expose this method as an ordinary user route, auto-reset by timeout, or
run it while original workers are active. Firebase Auth revocation has no
request-id/fencing API; stopping the old worker is a required safety precondition,
not an optional operational shortcut. The recovery path is covered in the emulator.

## Scope of evidence

Read `VERIFICATION.md`. C# and Windows UI were not changed or verified in this
slice. Root source/config files were not changed. Graphify regeneration was
omitted to respect the user's restriction to `apps/server`.
