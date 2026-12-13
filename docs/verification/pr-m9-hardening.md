# M9 Verification: Hardening and Observability

## Scope

- Rate limiting (`lib/rate-limiter.ts`, `middleware/rate-limit.ts`) on auth, queue join, decision, message, report, and call invite routes (`429 RATE_LIMIT_EXCEEDED` + `Retry-After`).
- Request hardening (`middleware/request-hardening.ts`, `app.ts`): `secureHeaders()`, JSON content-type enforcement (`jsonContentTypeMiddleware`) on `/api/v1/*`, and body-size limits (`413`/`415`).
- Structured observability (`middleware/request-logger.ts`, `lib/logger.ts`) and dependency readiness endpoint (`GET /ready`).
- Additional branch tests (`tests/routes/realtime-branches.test.ts`) covering websocket error paths.

## Log Redaction and DTO Privacy Review

- Verified log emitters (`middleware/request-logger.ts`, `middleware/error.ts`, `lib/logger.ts`, `realtime/hub.ts`): only `requestId`, `method`, `path`, `status`, `durationMs`, entity ids (`userId`, `connectionId`, `targetId`), and sanitized error names/codes are logged.
- Verified absent from logs: `Authorization` headers, bearer/SFU tokens, query strings, request/response bodies, SDP offers/answers, ICE candidates, message content, `birthDate`, and media payloads.
- Verified response DTOs: `toPublicUser` omits `birthDate`; `/health` returns `{ status, service }` and `/ready` returns `{ status, service, checks }` with boolean flags only, without secrets or connection strings.

## Gate Commands

- `pnpm quality` (pass: oxlint, oxfmt, typecheck, check:lines, check:emoji)
- `pnpm --dir apps/server test:coverage` (pass: 66 test files, 405 tests)
- `pnpm --dir apps/server build` (pass)

## Review head re-run

After the rebase onto F8 and the readiness fixes, the gates pass at 74 test
files / 500 unit tests (92.27% statements). See `docs/verification/pr-50-m9.md`.
