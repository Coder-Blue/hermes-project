# Client-server integration

The Windows client and the Hono server share one HTTP and WebSocket contract.
The server owns all durable state; the client renders it and never invents a
match, friendship, or block.

## Runtime configuration

### Server

| Variable                    | Values                              | Notes                                             |
| --------------------------- | ----------------------------------- | ------------------------------------------------- |
| `PERSISTENCE`               | `memory`, `firestore`               | Production Firebase requires `firestore`.         |
| `FIREBASE_MODE`             | `disabled`, `emulator`, `production` | Selects the Firebase verifier and data adapters.  |
| `ALLOW_DEV_AUTH`            | `true`, `false`                     | Local only; rejected with `NODE_ENV=production`.  |
| `NODE_ENV`                  | `development`, `test`, `production` | Use `development` for local dev tokens.           |
| `DECISION_WINDOW_SECONDS`   | `1` to `86400`                      | Decision window after a Spark ends.               |
| `CALL_RING_TIMEOUT_SECONDS` | `5` to `300`                        | Ring timeout before a call becomes missed.        |
| `MAX_BODY_BYTES`            | `1024` to `1048576`                 | JSON request limit.                               |
| `LIVEKIT_URL/API_KEY/SECRET`| optional                            | Enables verifiable group SFU tokens.              |
| `REDIS_URL`                 | optional                            | Redis pub/sub for multi-instance WebSocket fan-out. |
| `CRON_SECRET`               | optional, 16+ chars                 | Auth for `/internal/sweep` on Vercel Cron.        |
| `TURN_PROVIDER`             | `auto`, `coturn`, `cloudflare`, `stun` | Selects the TURN credential source.             |
| `TURN_KEY_ID`               | optional                            | Cloudflare Realtime TURN key ID.                  |
| `TURN_KEY_API_TOKEN`        | optional                            | Cloudflare Realtime TURN key secret.              |
| `TURN_URLS`                 | optional                            | Comma-separated `turn:` or `turns:` URLs.         |
| `TURN_SECRET`               | optional                            | coturn REST secret, at least 32 characters.       |
| `TURN_TTL_SECONDS`          | `60` to `3600`                      | Lifetime of issued TURN credentials.              |
| `STUN_URLS`                 | optional                            | Comma-separated `stun:` URLs; public default.     |

### Client

| Variable                    | Default                 | Notes                                      |
| --------------------------- | ----------------------- | ------------------------------------------ |
| `HERMES_API_URL`            | `http://localhost:3000` | Absolute http or https URL.                |
| `HERMES_AUTH_MODE`          | `dev`                   | `dev` or `firebase`.                       |
| `HERMES_FIREBASE_API_KEY`   | empty                   | Required in Firebase mode.                 |
| `HERMES_REQUEST_TIMEOUT_SECONDS` | `30`               | Accepted range is 5 to 300 seconds.        |

The same values can be baked into a release build with MSBuild properties:
`-p:HermesApiUrl=... -p:HermesAuthMode=... -p:HermesFirebaseApiKey=...`. The
release workflow maps repository Variables to those properties. Environment
variables override the compiled values at runtime.

The client stores the current session credential in
`%LOCALAPPDATA%\Hermes\session.dat`, encrypted with Windows DPAPI
(`DataProtectionScope.CurrentUser`). On startup `LoginForm` validates the saved
credential through `/auth/session` and `/profile`, refreshes it when near expiry,
and opens the main shell directly when valid. Sign-out, expired refresh tokens,
and rejected restore credentials delete the stored file; a transient network
failure keeps it for the next launch. The client also applies Per-Monitor V2 DPI
scaling to programmatic dialogs and enlarges the initial shell window on
high-resolution displays within the working area.

## Local two-user flow

1. Start the server with dev auth:

   ```powershell
   $env:NODE_ENV = "development"
   $env:ALLOW_DEV_AUTH = "true"
   pnpm --dir apps/server dev
   ```

2. Start two client instances:

   ```powershell
   dotnet run --project apps/client/client.csproj
   dotnet run --project apps/client/client.csproj
   ```

3. Sign in with different email addresses. Dev mode derives a stable `dev-u-*`
   token from the email; the server records the UID. Complete the age dialog on
   first sign-in.

4. In one client choose `Ghép đơn` and press `Tham gia ngay`. In the other do
   the same; the server pairs the queue entries. The Spark dialog polls
   `GET /api/v1/spark/session`, then offers Connect, Skip, and End.

5. A mutual Connect creates one friendship and one conversation. The friend list
   and chat list refresh from the server. `Chế độ hẹn hò` enables Date mode on
   the profile and joins the filtered queue; a mismatch stays queued without a
   rejection event.

6. `Ghép nhiều` creates a Room or joins a Room with the pasted code. The server
   enforces the three-to-five cap and removes blocked participants.

## Endpoints used by the client

| Area       | Endpoint                                                        |
| ---------- | --------------------------------------------------------------- |
| Session    | `GET /api/v1/auth/session`, `POST /api/v1/auth/verify-age`       |
| Profile    | `GET/PATCH /api/v1/profile`                                     |
| Friends    | `GET /api/v1/friends`, `GET /api/v1/friends/presence`, DELETE friend, blocks |
| Chat       | `GET /api/v1/conversations`, page messages, send, delivered, read |
| Spark      | queue join/leave, session status, end, skip, decision           |
| Rooms      | list, create, get, join, leave, end, SFU token                   |
| Calls      | active, invite, get, accept, decline, end                        |
| Media      | `GET /api/v1/realtime/ice`, `GET /api/v1/realtime/ws`            |
| Reports    | `GET/POST /api/v1/reports`                                      |
| Realtime   | `GET /api/v1/realtime/ws` with a bearer token                    |

Every mutating request that the server marks idempotent sends a fresh
`Idempotency-Key`. The client refreshes an expiring Firebase token before the
request; the server verifies the token on every call.

## Error contract

The client reads `{ "error": { "code", "message", "requestId" } }` and shows the
Vietnamese `message` in the UI. It never shows a stack trace or a provider error.
`401` clears the action, `403` explains the block or friendship state, `409`
explains a duplicate or expired transition, and `429` asks the user to wait.

## Privacy boundary

- Birth dates stay server-side. The client sends a date only during age
  verification and never receives it back.
- Decisions are private. The client never receives a partner decision or a
  rejection reason.
- Reports contain only the category, the reporter's description, and an
  optional Spark id the reporter participated in.
- Logs carry ids and outcomes, never tokens, SDP, ICE candidates, message
  bodies, or media.

## Realtime events

After sign-in the shell opens `/api/v1/realtime/ws` with the bearer token,
sends a ping every 20 seconds, and listens for `domain.event` frames. It
refreshes the friend list on `friendship.created`, `friend.removed`, and
`presence.updated`, refreshes the chat list on `chat.message.sent`, and shows
`chat.typing` frames from the active conversation partner. The media surface
relays `call.chat` frames for Spark, direct-call, and Room side chat and closes
when it receives `spark.ended`; terminal signaling errors close the call instead
of leaving capture running. Frame payloads are parsed; tokens, SDP, ICE
candidates, and message bodies are never logged.

## Remaining integration work

The server-backed Spark, Room, and direct-call lifecycles and the realtime event
stream are wired. The media path is implemented with a WebView2 surface:

- camera and microphone capture through `navigator.mediaDevices.getUserMedia`;
- WebRTC offer/answer/ICE exchange over the existing realtime frames;
- short-lived coturn credentials from `GET /api/v1/realtime/ice`;
- LiveKit client rendering for three-to-five person Rooms;
- incoming-call ring UI and remote end, decline, and missed handling;
- a `spark.ended` event from the server that closes the media surface for both
  sides when a Spark is ended or blocked;
- Block and Report controls on one-to-one media calls;
- a Spark-side Friend action that ends the call before submitting the private
  Connect decision, plus a private side chat during Spark, direct-call, and
  Room media;
- a visible connection-quality label driven by peer RTP statistics and LiveKit
  quality events, with automatic camera-off when quality stays poor so audio
  keeps flowing.

Media must not be recorded or sampled without explicit consent and a visible
indicator.
