# Deploy Hermes on Vercel

This is the Vercel path for the Hono server. It replaces the Azure VM, Caddy,
and coturn with Vercel Functions, Vercel Cron, a managed Redis, and Cloudflare
TURN.

LiveKit Cloud remains the SFU for group Rooms. Firebase remains auth and data.

## What Vercel runs

- `apps/server/api/server.ts`: Vercel Function exporting the non-listening Node
  HTTP server with Hono HTTP and WebSocket upgrade handlers.
- `apps/server/src/node-server.ts`: shared server factory using
  `createAdaptorServer`; `src/server.ts` listens locally, while Vercel starts
  the exported server on its own.
- `apps/server/vercel.json`: install/build commands, Hobby-safe function
  duration and daily sweep cron, and the rewrite from every path to
  `/api/server`.
- Vercel Cron calls `/internal/sweep` with `Authorization: Bearer
  <CRON_SECRET>`.
- Vercel does not run `src/dev.ts`; no `setInterval` timers run in production.

Redis pub/sub is required because two WebSocket connections can land on
different Vercel instances. The hub uses Redis to fan out signaling, presence,
call events, and domain events to every instance.

## 1. Create the external services

### Redis

Create a Redis database from the Vercel Marketplace, or use any Redis provider
with a TCP/Redis URL. Copy the `REDIS_URL`; it should look like:

```text
rediss://default:password@host:6379
```

### Cloudflare TURN

Create a Cloudflare Realtime TURN key:

```bash
npx cf realtime turn keys create --name hermes-production
```

Store the returned `uid` as `TURN_KEY_ID` and `secret` as
`TURN_KEY_API_TOKEN`. The server calls Cloudflare's
`generate-ice-servers` endpoint and returns the short-lived credentials to the
client. No coturn or UDP ports are needed.

### LiveKit Cloud

Keep the existing `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`.
They are used for group Rooms.

### Firebase

For Vercel, do not mount a service-account file. Use the two environment
values already supported by the server:

```text
FIREBASE_CLIENT_EMAIL
FIREBASE_PRIVATE_KEY
```

The private key must keep its newline characters. In the Vercel dashboard,
paste it as a single value and replace literal newlines with `\n` only if the
dashboard stores it that way.

## 2. Import the project

Create a Vercel project with:

- Root Directory: `apps/server`
- Framework Preset: Other
- Install Command: `pnpm install --frozen-lockfile`
- Build Command: `pnpm build`
- Node.js: 24.x

`apps/server/vercel.json` sets the install/build commands, function duration,
cron, and the rewrite to `api/server.ts`. Every path, including
`/api/v1/realtime/ws`, reaches the Hono server. The checked-in empty `public/`
directory satisfies Vercel's static output check for the Other framework
preset.

## 3. Set environment variables

Production and Preview:

```text
NODE_ENV=production
PERSISTENCE=firestore
FIREBASE_MODE=production
FIREBASE_PROJECT_ID=...
FIREBASE_DATABASE_URL=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY=...

LIVEKIT_URL=wss://...
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...

REDIS_URL=rediss://...
CRON_SECRET=<random 32+ character secret>

TURN_PROVIDER=cloudflare
TURN_KEY_ID=...
TURN_KEY_API_TOKEN=...
TURN_TTL_SECONDS=300

NODE_OPTIONS=--experimental-require-module
```

`NODE_OPTIONS=--experimental-require-module` is required on Vercel: Vercel
disables `require(esm)` by default, and Firebase Admin's CommonJS `jwks-rsa`
loads the ESM-only `jose` package. Do not set `ALLOW_DEV_AUTH=true` in
production.

The client build variables stay separate:

```text
HERMES_API_URL=https://your-vercel-domain
HERMES_AUTH_MODE=firebase
HERMES_FIREBASE_API_KEY=...
```

## 4. Create the Redis and TURN checks

The readiness endpoint should include Firebase and auth checks:

```bash
curl -fsS https://your-vercel-domain/health
curl -fsS https://your-vercel-domain/ready
```

The ICE endpoint must return a TURN entry:

```bash
curl -fsS -H "Authorization: Bearer $TOKEN" \
  https://your-vercel-domain/api/v1/realtime/ice
```

With `TURN_PROVIDER=cloudflare`, the response contains
`turn:turn.cloudflare.com` URLs and a short-lived Cloudflare username and
credential.

## 5. Verify Redis fan-out

Open two WebSocket clients on different Vercel instances, or open two app
sessions. Send a chat message or start a Spark. Both sides must receive the
event. If they do not:

```bash
# Vercel runtime logs
vercel logs --prod
```

Look for `ws.relay.redis.ready` and `ws.relay.publish.failed`.

## 6. Cron and connection duration

`vercel.json` uses Hobby-compatible defaults so the project deploys without a
plan upgrade:

- `maxDuration: 300`
- cron `0 3 * * *`, once per day

Vercel Cron sends the `CRON_SECRET` in the `Authorization` header. Without the
secret, the route is not registered.

Vercel Functions cap a WebSocket connection at the function duration:

- Hobby: 300 seconds.
- Pro: 800 seconds.
- Enterprise extended beta: up to 1800 seconds.

The Windows client reconnects with a 5-second timer when the socket closes, so
a connection that reaches the cap reconnects without losing the media peer
connection.

Minute cron requires Pro. On Hobby, Vercel rejects cron expressions that run
more than once per day, so use an external cron service every minute to call:

```bash
curl -fsS \\
  -H "Authorization: Bearer $CRON_SECRET" \
  https://your-vercel-domain/internal/sweep
```

On Pro, change the schedule in `apps/server/vercel.json` to `* * * * *` and
raise `maxDuration` to `800`.

## 7. Custom domain

Add your domain in Vercel, Project, Settings, Domains. Point the DNS record at
the value Vercel shows. If you keep a DuckDNS hostname, use Vercel's assigned
A record for an apex-style name or a CNAME if your DNS provider supports it.

Do not keep the old Caddy or Azure origin active after the DNS cutover.

## 8. Test the deployment

1. Sign in with two accounts.
2. Join the one-to-one queue from both.
3. Confirm local and remote camera tiles.
4. Close one media window and confirm the peer media closes.
5. Send a chat message while both WebSockets are connected.
6. Join a LiveKit Room with three accounts.
7. Leave the app idle for more than 5 minutes and confirm the client
   reconnects and still receives events.

## 9. Rollback

Keep the Azure deployment and `.env` until the Vercel smoke test passes. To
roll back, point DNS to Azure and restore the old client `HERMES_API_URL`.
The Firestore data is shared by both deployments, so do not run both against
the same project while changing schema or rules.

## Limits

- Vercel cannot host coturn; Cloudflare TURN or LiveKit-for-1:1 is required.
- Vercel Functions have a maximum connection duration. The checked-in
  `maxDuration` is 300 seconds for Hobby; Pro allows 800 seconds.
- Redis is required for multi-instance WebSockets.
- Serverless functions still need one region close to users; `iad1` is the
  default, so set the region to Singapore or another region near Vietnam.
- Long-lived WebSocket connections are billed as function execution. Compare
  the cost with a small always-on App Service instance before committing.
