# Staging integration runbook and observability spec (F10)

Owner: iamzyzy (Vy Phan) with Carliouz (Phuc) for server composition and
end-to-end staging walkthrough.

## 1. Prerequisites before live staging run

1. **Server composition switch (Carliouz)**: wire F2 (`auth-verifier.ts`),
   F3–F8 Firestore/Realtime Database repositories, and `TokenVerifier` into
   `createRealtimeServerApp` when `FIREBASE_MODE=production`.
2. **Environment secrets** (stored in local `.env` or host secret store, never
   committed to Git):
   - Firebase Admin: `FIREBASE_MODE=production`,
     `FIREBASE_PROJECT_ID=hermes-project-209b6`,
     `FIREBASE_DATABASE_URL=https://hermes-project-209b6-default-rtdb.asia-southeast1.firebasedatabase.app`,
     `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
   - LiveKit Cloud: `LIVEKIT_URL=wss://hermes-qwoziuk6.livekit.cloud`,
     `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`

## 2. Deploy rules and indexes

```bash
pnpm exec firebase login
pnpm exec firebase deploy --project hermes-project-209b6 --only firestore:rules,firestore:indexes,database
```

## 3. Dashboards for error codes and latency (no request bodies)

M9 structured logs (`src/middleware/request-logger.ts` and
`src/middleware/error.ts`) emit JSON lines with zero request bodies, tokens,
SDP, ICE candidates, birth dates, or message bodies:

- `http.request.completed`: `requestId`, `method`, `path`, `status`,
  `durationMs`, `userId`
- `http.request.rejected`: `requestId`, `code`, `status`
- `http.request.failed`: `requestId`, `errorName`, `errorMessage`

Configure staging dashboards and alerts over these log fields:

1. **Route latency (`p50`, `p95`, `p99`)**: group `http.request.completed` by
   `(method, path)` over `durationMs`; alert when `p95 > 1000` ms for 5 minutes.
2. **Error code breakdown**: count `http.request.rejected` grouped by
   `(code, status)`; alert on spikes in `503` (`AUTH_NOT_CONFIGURED`,
   `PERSISTENCE_UNAVAILABLE`, `LIVEKIT_UNAVAILABLE`, `SFU_NOT_CONFIGURED`) or
   `429` (`RATE_LIMIT_EXCEEDED`).
3. **Unhandled 5xx rate**: count `http.request.failed` events; each one is a
   `500` with no `status` field in the payload. Alert on any sustained rate.

## 4. Live staging smoke checklist

1. Verify `GET /health` and `GET /ready` (200 with boolean checks) and reject
   unauthenticated `/api/v1/auth/session` (401).
2. Sign in two staging accounts, complete 18+ age gate, confirm `birthDate` is
   absent from responses and logs.
3. Join queue, match, end Spark, submit mutual `accept`, send chat message,
   create Room, request `/api/v1/rooms/:id/sfu-token` (`verifiable: true`), and
   test direct call + block eviction.
4. BLOCKED: record the live run output in `docs/VERIFICATION.md`. VPS hosting
   and a staging Firebase ID token were not available, so the staging smoke has
   not run. The local dev smoke passed 14/14. The F10 working checklist was
   completed and removed with `PROBLEMS-TASKS.md`.
