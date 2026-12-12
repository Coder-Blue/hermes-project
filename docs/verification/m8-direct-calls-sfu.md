# M8 Verification: Direct Calls and SFU Token Boundary

## Scope

- `apps/server/src/domain/call.ts`: pure direct call state transitions (`ringing -> accepted -> ended`, `declined`, `cancelled`, `missed`) and timeout checks.
- `apps/server/src/repositories/call-repository.ts`: `CallRepository` port and in-memory adapter enforcing one active call per user.
- `apps/server/src/realtime/sfu.ts`: `SfuTokenIssuer` boundary and opaque, non-verifiable development token issuer (`30s`–`900s` bounded TTL, no embedded room/user ids).
- `apps/server/src/services/call-service.ts`: idempotent invite, friendship/block/suspension rechecks on accept, ringing timeout sweep, auto-end on block/unfriend, and room-scoped SFU token issuance.
- `apps/server/src/routes/calls.ts`, `apps/server/src/routes/rooms.ts`, `apps/server/src/realtime/signaling.ts`: HTTP call lifecycle endpoints, `POST /api/v1/rooms/:roomId/sfu-token`, and WebRTC `targetType: "call"` relay authorization.

## Verification

- `pnpm quality`: 0 oxlint warnings/errors, oxfmt clean, `tsc` clean across `src` and `tests`, line-count and emoji checks clean.
- `pnpm --dir apps/server test:coverage`: 59 test files, 380 tests passed (including `domain/call.test.ts`, `repositories/call-repository.test.ts`, `realtime/sfu.test.ts`, `routes/calls.test.ts`, and `routes/calls-refusals.test.ts`).
- `pnpm --dir apps/server build`: clean TypeScript build.
