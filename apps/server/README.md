# Hermes server

Hono API service for the Hermes Windows client. It implements auth and the 18+
age gate, profiles and Date mode, queue and matching, decisions, friendship,
block, reports, chat, rooms, direct calls, SFU token issuance, hardening, and
authenticated realtime signaling.

The default runtime uses in-memory repositories. Set `PERSISTENCE=firestore`
with a Firebase project or the emulators to use Firebase Auth, Firestore, and
the Realtime Database queue through the same ports.

Read the repository-level [README](../../README.md), [AGENTS.md](../../AGENTS.md),
[docs/DEVELOPMENT.md](../../docs/DEVELOPMENT.md), and
[docs/INTEGRATION.md](../../docs/INTEGRATION.md) first.

## Local development

```bash
pnpm install
cp .env.example .env
# Set ALLOW_DEV_AUTH=true and NODE_ENV=development only for local dev tokens.
pnpm dev
```

The dev server listens on `http://localhost:3000`.

- `GET /health` returns the service status.
- `GET /ready` reports `authVerifier` and, with Firestore persistence,
  `auth`, `firestore`, and `database`.
- `GET /api/v1/auth/session` requires a bearer token.

With `ALLOW_DEV_AUTH=true` and `NODE_ENV=development`, a token of the form
`dev-<uid>` is accepted for manual testing:

```bash
curl -H "Authorization: Bearer dev-alice" http://localhost:3000/api/v1/auth/session
```

Production authentication is provided by the Firebase Admin token verifier.

## Environment

- `PERSISTENCE=memory|firestore`; production Firebase requires `firestore`.
- `FIREBASE_MODE=disabled|emulator|production`.
- `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_URL`, and optional
  `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY`.
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` for the group SFU.
- `DECISION_WINDOW_SECONDS`, `CALL_RING_TIMEOUT_SECONDS`, `MAX_BODY_BYTES`.

Secrets belong in the host secret store or `.env` on the server, never in Git.
The Vercel runbook is
[docs/DEPLOY-VERCEL.md](../../docs/DEPLOY-VERCEL.md); the Azure fallback is
[docs/DEPLOY-AZURE.md](../../docs/DEPLOY-AZURE.md). Keep production
credentials outside the repository.

## Verification

```bash
pnpm quality
pnpm --dir apps/server test
pnpm --dir apps/server test:emulator
pnpm --dir apps/server test:coverage
pnpm --dir apps/server build
```
