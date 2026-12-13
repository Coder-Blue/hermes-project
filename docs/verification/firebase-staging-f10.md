# F10 pre-staging verification (secret audit, smoke readiness, dashboards)

Date: 2026-12-13. Branch: `feat/firebase-f10`.
Base: `origin/main` at `a4f68bf` (F9 #52 merged).

## Scope completed

- Deployed `firestore.rules`, `firestore.indexes.json`, and `database.rules.json`
  to live Firebase project `hermes-project-209b6` (`Deploy complete!`):
  - `firestore.indexes.json` deployed to `(default)` database;
  - `firestore.rules` released to `cloud.firestore`;
  - `database.rules.json` released to `hermes-project-209b6-default-rtdb`.
- Added `apps/server/tests/firebase/staging-readiness.test.ts` verifying:
  - zero private keys, `LIVEKIT_API_SECRET`, or Firebase Admin credentials
    appear in `apps/server/src`, `apps/client`, `.env.example`, or
    `.env.emulator.example`;
  - a full `NODE_ENV=production` Hono smoke flow (`auth/session`,
    `verify-age`, `spark/queue`, `spark/end`, `decision`, `conversations`,
    `rooms`, `sfu-token` with `createLiveKitController`) emits structured
    `http.request.completed` logs and leaks zero secrets, tokens, `birthDate`,
    or message bodies in responses or logs.
- Added `docs/STAGING-F10.md` documenting the Firebase rules/indexes deploy
  command, staging env contract, M9-backed error-code and latency dashboards
  (without request bodies), and live smoke walkthrough checklist.

## Remaining live-staging items

The live WinForms-to-staging smoke walkthrough, staging log dashboard setup,
and final `docs/VERIFICATION.md` signoff remain open in `PROBLEMS-TASKS.md`
until `Carliouz` wires default Firebase persistence in `app.ts` and the live
staging run executes.
