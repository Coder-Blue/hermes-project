# Hermes server

Hono API and realtime signaling service for the Hermes Windows client.

Read the repository-level [README](../../README.md), [AGENTS.md](../../AGENTS.md),
and [docs/DEVELOPMENT.md](../../docs/DEVELOPMENT.md) first.

## Local development

```bash
pnpm install
pnpm dev
```

The dev server listens on `http://localhost:3000`. `GET /health` returns a
JSON readiness payload.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
```

Lint and formatting run from the repository root with `pnpm lint` and
`pnpm format:check`.
