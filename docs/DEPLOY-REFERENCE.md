# Hermes deployment reference

This file is the reference companion to [DEPLOY.md](DEPLOY.md). The primary
runbook covers the VPS, DNS, firewall, environment, startup, health checks, TLS,
and logs. This file covers image publishing, upgrades, rollback, the systemd
alternative, backups, the Windows client build setting, troubleshooting, and the
security checklist.

## GHCR image publishing

The `server-image` workflow runs on `v*` tags and manual dispatch. A tag
`v1.2.3` publishes:

```text
ghcr.io/owner/repository/server:v1.2.3
ghcr.io/owner/repository/server:latest
```

The image name is lowercased because container registries require lowercase
repository names. Manual dispatch publishes `sha-<12 characters>` and `latest`.

The workflow uses `actions/checkout@v7`, `docker/setup-buildx-action@v4`,
`docker/login-action@v4`, and `docker/build-push-action@v7`. It logs in with the
repository `GITHUB_TOKEN`, pushes to GitHub Container Registry, and uses the
GitHub Actions cache.

The package is private by default. Either make it public in the repository
package settings, or authenticate on the VPS with a token that has
`read:packages`:

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u OWNER --password-stdin
```

Set `HERMES_SERVER_IMAGE` in `.env` to the published tag, then pull:

```bash
cd /opt/hermes
docker compose pull hermes-server
docker compose up -d --no-build --force-recreate hermes-server
```

Expected output:

```text
hermes-server Pulled
 Digest: sha256:...
 Status: Downloaded newer image for ghcr.io/owner/repository/server:latest
```

Confirm the running digest:

```bash
docker image inspect --format '{{index .RepoDigests 0}}' \
  ghcr.io/owner/repository/server:latest
```

Use a read-only token on the VPS. Keep write-capable tokens in GitHub Actions
only.

## Upgrade

For a source build:

```bash
cd /opt/hermes
git pull --ff-only
docker compose build --pull hermes-server
docker compose up -d --no-deps hermes-server
```

For a published image:

```bash
cd /opt/hermes
docker compose pull hermes-server
docker compose up -d --no-deps hermes-server
```

Then verify:

```bash
docker compose ps
curl -fsS https://api.example.com/health
curl -sS https://api.example.com/ready
```

Caddy keeps running during a server-only upgrade. Recreate Caddy only when the
Caddyfile or Compose networking changed:

```bash
docker compose restart caddy
```

## Rollback

Record the previous tag or image id before every upgrade:

```bash
docker image inspect --format '{{.Id}}' hermes-server:local
```

For a published image, set `HERMES_SERVER_IMAGE` to the previous version:

```bash
cd /opt/hermes
HERMES_SERVER_IMAGE=ghcr.io/owner/repository/server:v1.2.2 \
  docker compose pull hermes-server
HERMES_SERVER_IMAGE=ghcr.io/owner/repository/server:v1.2.2 \
  docker compose up -d --no-deps --force-recreate hermes-server
```

For a local build, tag the known-good image before upgrading:

```bash
docker image tag hermes-server:local hermes-server:previous
```

Use the tag from `HERMES_SERVER_IMAGE` instead of `hermes-server:local` when
the compose file names a registry image.

Restore it:

```bash
HERMES_SERVER_IMAGE=hermes-server:previous \
  docker compose up -d --no-deps --force-recreate hermes-server
```

After either rollback, confirm `/health` and `/ready` and inspect the server
logs. Roll back the Caddyfile with `git checkout -- deploy/Caddyfile` and
`docker compose restart caddy` if the proxy was part of the change.

## systemd alternative

Use this path when the VPS must not run Docker. The unit expects the repository
at `/opt/hermes`, the built server at `/opt/hermes/apps/server`, Node at
`/usr/bin/node`, and secrets at `/etc/hermes/hermes.env`.

### Unit contract

`deploy/hermes-server.service` runs as `User=hermes` and `Group=hermes`, starts
`/usr/bin/node dist/dev.js` from `/opt/hermes/apps/server`, and reads
`/etc/hermes/hermes.env` before dropping privileges. `Restart=on-failure`
restarts a crashed process. The hardening options keep the unit useful without
a container:

- `NoNewPrivileges=true` blocks setuid escalation;
- `PrivateTmp=true` and `PrivateDevices=true` isolate temporary files and
  devices;
- `ProtectSystem=strict` makes the filesystem read-only except for
  `ReadWritePaths=/var/log/hermes`;
- kernel, clock, hostname, namespace, and control-group protections are enabled;
- `CapabilityBoundingSet=` and `AmbientCapabilities=` are empty because the
  process binds port 3000 and needs no capabilities.

The unit keeps no comments; this section is the explanation.

### Install Node.js 24 and pnpm

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install --global pnpm@12.28.0
node --version
```

Expected output starts with `v24.`.

### Create the account and build

```bash
sudo useradd --system --home /opt/hermes --shell /usr/sbin/nologin hermes
sudo mkdir -p /opt/hermes /etc/hermes /var/log/hermes
sudo chown -R hermes:hermes /opt/hermes /var/log/hermes
sudo -u hermes git clone https://github.com/OWNER/REPOSITORY.git /opt/hermes
cd /opt/hermes/apps/server
sudo -u hermes pnpm install --frozen-lockfile
sudo -u hermes pnpm build
sudo -u hermes pnpm prune --prod
```

Create `/etc/hermes/hermes.env` with the same values as the Compose `.env`,
including `PERSISTENCE=firestore`. `HERMES_DOMAIN` and
`HERMES_SERVER_IMAGE` are not needed by systemd. Protect the file:

```bash
sudo install -m 600 /dev/null /etc/hermes/hermes.env
sudo "${EDITOR:-nano}" /etc/hermes/hermes.env
```

The service manager reads `EnvironmentFile=` as root before starting the
process, so root-owned mode `600` is correct.

### Install and start the unit

```bash
cd /opt/hermes
sudo cp deploy/hermes-server.service /etc/systemd/system/hermes-server.service
sudo systemctl daemon-reload
sudo systemctl enable --now hermes-server
sudo systemctl status hermes-server --no-pager
```

Expected state:

```text
Active: active (running)
```

Logs:

```bash
sudo journalctl -u hermes-server -f
```

### Install Caddy natively

```bash
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | \
  sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | \
  sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update
sudo apt-get install -y caddy
sudo cp /opt/hermes/deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl edit caddy
```

Add this override:

```ini
[Service]
Environment=HERMES_DOMAIN=api.example.com
Environment=HERMES_UPSTREAM=127.0.0.1:3000
```

Then reload:

```bash
sudo systemctl daemon-reload
sudo systemctl restart caddy
sudo systemctl status caddy --no-pager
```

The same `/health` and `/ready` checks apply. The unit's `ReadWritePaths` entry
requires `/var/log/hermes` to exist, which the commands above create.

## Backups

Firestore is the durable store. The server keeps no durable database files, and
Realtime Database holds only queue and presence metadata.

Enable Firestore scheduled backups or exports in Google Cloud. An export to a
bucket the project can read is enough:

```bash
gcloud firestore export "gs://hermes-backups/$(date +%Y%m%dT%H%M%S)" \
  --project your-production-project
```

Realtime Database is transient. A JSON export is useful for debugging, not as
a restore source for message history:

```bash
npx firebase-tools database:get / --project your-production-project \
  > "rtdb-$(date +%F).json"
```

Back up the deployment configuration, encrypted, because it contains secrets:

```bash
sudo tar -czf - -C /opt/hermes .env compose.yaml deploy/Caddyfile \
  | gpg --symmetric --cipher-algo AES256 \
      --output "/root/hermes-config-$(date +%F).tar.gz.gpg"
sudo chmod 600 /root/hermes-config-*.tar.gz.gpg
```

Copy it off the VPS and delete the local copy. Never commit it.

Caddy certificates are reproducible from `caddy_data`; keep the volume but do
not treat it as a data backup.

Restore test: decrypt and unpack the configuration archive into `/opt/hermes`,
restore the Firestore export with `gcloud firestore import`, then run
`docker compose up -d`. Test this quarterly; an untested backup is not a backup.

## Client build-time configuration

The Windows client takes its API origin from the build-time `HERMES_API_URL`
variable. The value is compiled into the binary; changing the API host requires
a new build. The current demo screens do not call the API yet, so this is a
release-pipeline contract until the typed HTTP client lands.

PowerShell:

```powershell
$env:HERMES_API_URL = "https://api.example.com"
dotnet build apps/client/client.csproj -warnaserror
dotnet publish apps/client/client.csproj -c Release -r win-x64 --self-contained false
```

Command prompt:

```bat
set HERMES_API_URL=https://api.example.com
dotnet build apps/client/client.csproj -warnaserror
```

Bash:

```bash
HERMES_API_URL=https://api.example.com \
  dotnet build apps/client/client.csproj -warnaserror
```

Use `https://`, never `http://`, and never a development token. The realtime
client derives `wss://api.example.com/api/v1/realtime/ws` from the same origin
when it is wired.

## Troubleshooting

### Caddy cannot issue a certificate

Check DNS, then ports:

```bash
dig +short api.example.com
sudo ufw status
docker compose logs --tail=100 caddy
```

A wrong A record or a closed port 80 produces repeated ACME failures. Fix DNS
or the firewall, then `docker compose restart caddy`. Repeated failures may hit
certificate authority rate limits; wait before retrying.

### `502 Bad Gateway`

Caddy is up but the server is not. Check:

```bash
docker compose ps
docker compose logs --tail=200 hermes-server
```

The server refuses to start when required production Firebase values are
missing or invalid. Startup errors are logged before the listener opens.

### `ALLOW_DEV_AUTH is not permitted when NODE_ENV is production`

Set `ALLOW_DEV_AUTH=false` or remove the line from `.env`. The server will not
start with development authentication in production.

### `PERSISTENCE=firestore is required when FIREBASE_MODE=production`

Add `PERSISTENCE=firestore` to `.env`. Production Firebase mode and in-memory
repositories are deliberately incompatible.

### `503` from `/ready`

Read the health payload and the server log:

```bash
curl -sS https://api.example.com/ready
docker compose logs --tail=200 hermes-server
```

Each readiness key reports whether that dependency is configured. `auth`,
`firestore`, and `database` come from the Firebase runtime; `authVerifier`
reports whether a token verifier was composed. On a build that predates the
Firebase composition,
`/ready` returns `503` with
`{"status":"not_ready","service":"hermes-server","checks":{"authVerifier":false}}`
and auth-protected routes return `503 AUTH_NOT_CONFIGURED`. Deploy an image that
includes the composition before sending traffic.

### `413 Payload Too Large`

The request body exceeded 64 KiB. Caddy rejects it before the Hono body limit.
Images and avatars are not proxied by this deployment; keep uploads on a
separate storage path.

### Disk is filling with logs

Confirm the Compose logging caps are in effect:

```bash
docker compose config --format json | grep -A3 max-size
```

Rotate or remove old container logs only after exporting what is needed.

## Security checklist

- Only ports 22, 80, 443/tcp, and 443/udp are open; port 3000 is private.
- `.env` is mode `600`, owned by the deploy user, and absent from Git.
- `ALLOW_DEV_AUTH` is `false` or absent in production.
- `PERSISTENCE=firestore` is set whenever `FIREBASE_MODE=production`.
- Firebase service account and LiveKit secrets never enter the client or the
  image.
- GHCR pulls use a `read:packages` token; write tokens stay in GitHub Actions.
- Caddy sets HSTS, frame denial, referrer policy, permissions policy, and a
  no-content CSP on API responses.
- Caddy and the app both cap JSON bodies at 64 KiB.
- Caddy access logging stays off by default; if enabled, redact the `token`
  query parameter.
- Backups of `.env` are encrypted and stored off the VPS.
