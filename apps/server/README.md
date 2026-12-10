# Hermes server

Hono API service for the Hermes Windows client. The current baseline contains
the HTTP application factory, request ids, structured errors, Valibot request
parsing, an authentication boundary, and the session probe. Feature routes,
persistence, and realtime signaling are added slice by slice from
`PROBLEMS-TASKS.md`.

Read the repository-level [README](../../README.md), [AGENTS.md](../../AGENTS.md),
and [docs/DEVELOPMENT.md](../../docs/DEVELOPMENT.md) first.

## Local development

```bash
pnpm install
cp .env.example .env
# Set ALLOW_DEV_AUTH=true in .env only when you need local dev tokens.
pnpm dev
```

The dev server listens on `http://localhost:3000`.

- `GET /health` returns the service status.
- `GET /api/v1/status` returns the API version.
- `GET /api/v1/auth/session` requires a bearer token.

With `ALLOW_DEV_AUTH=true` and `NODE_ENV=development`, a token of the form
`dev-<uid>` is accepted for manual testing:

```bash
curl -H "Authorization: Bearer dev-alice" http://localhost:3000/api/v1/auth/session
```

Production authentication is provided by a `TokenVerifier` adapter owned by the
Firebase contributor. See `PROBLEMS-TASKS.md`.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm build
```

Lint, formatting, the file budget, and the emoji audit run from the repository
root with `pnpm quality`.
