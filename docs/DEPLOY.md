# Deploying the Hermes server

This runbook deploys `apps/server` to a single Ubuntu 24.04 VPS. Caddy owns
ports 80 and 443, terminates TLS, and proxies to the Hono server on the private
Compose network. The server is the only process that receives Firebase and
LiveKit credentials.

Vercel is the primary deployment path in
[DEPLOY-VERCEL.md](DEPLOY-VERCEL.md). Azure + DuckDNS is retained as a
fallback and is covered step by step in
[DEPLOY-AZURE.md](DEPLOY-AZURE.md). Reference material lives in
[DEPLOY-REFERENCE.md](DEPLOY-REFERENCE.md): GHCR publishing, upgrades and
rollback, the systemd unit, backups, client build configuration, and
troubleshooting.

## Deployment assets

| Path                              | Purpose                                                |
| --------------------------------- | ------------------------------------------------------ |
| `apps/server/Dockerfile`          | Multi-stage Node.js 24 Alpine image, non-root runtime  |
| `apps/server/.dockerignore`       | Keeps tests, local env files, and build output out     |
| `compose.yaml`                    | Server plus Caddy, named network, health-gated start   |
| `deploy/Caddyfile`                | TLS, security headers, 64 KiB body limit, reverse proxy |
| `deploy/hermes-server.service`    | systemd unit for a non-Docker server                   |
| `.github/workflows/server-image.yml` | Publishes `ghcr.io/<owner>/<repo>/server` on `v*` tags |
| `docs/DEPLOY-REFERENCE.md`        | Upgrade, rollback, backup, systemd, and client details |

## VPS requirements

| Resource | Minimum                                       |
| -------- | --------------------------------------------- |
| OS       | Ubuntu 24.04 LTS, x86_64 or aarch64           |
| CPU/RAM  | 1 vCPU, 1 GB RAM minimum; 2 GB recommended    |
| Disk     | 20 GB SSD                                     |
| Network  | Public IPv4, ports 22, 80, 443 reachable      |
| DNS      | One A record, for example `api.example.com` or a DuckDNS hostname |

Keep port 3000 closed to the internet. Only Caddy publishes ports.

## 1. DNS

Create an A record for the API hostname, then confirm propagation from the VPS:

```bash
dig +short api.example.com
```

Expected output is the VPS public address, for example:

```text
203.0.113.10
```

Wait for the record before starting Caddy. Certificate issuance fails while DNS
points elsewhere.

## 2. Firewall

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
sudo ufw status
```

Expected output:

```text
Status: active

To                         Action      From
--                         ------      ----
22/tcp                     ALLOW       Anywhere
80/tcp                     ALLOW       Anywhere
443/tcp                    ALLOW       Anywhere
443/udp                    ALLOW       Anywhere
```

## 3. Install Docker and the Compose plugin

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io \
  docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Verify:

```bash
docker --version
docker compose version
```

Expected output has the form:

```text
Docker version 29.x.y, build ...
Docker Compose version v5.x.y
```

Optional: allow the deploy user to run Compose without `sudo`:

```bash
sudo usermod -aG docker "$USER"
```

Log out and back in after that command. If the user is not added to the group,
prefix every Compose command with `sudo`.

## 4. Check out the repository

```bash
sudo mkdir -p /opt/hermes
sudo chown "$USER":"$USER" /opt/hermes
git clone https://github.com/OWNER/REPOSITORY.git /opt/hermes
cd /opt/hermes
git checkout main
```

## 5. Install the Firebase service account

The Compose stack mounts a service-account JSON file as a Docker secret. Create
the local secret directory on the VPS:

```bash
cd /opt/hermes
mkdir -p secrets
chmod 700 secrets
```

Upload the service-account JSON from your workstation:

```bash
scp -i ~/.ssh/hermes service-account.json \
  deploy@YOUR_VPS_IP:/opt/hermes/secrets/firebase-service-account.json
```

On the VPS, make it readable by the container's `node` user while keeping the
directory private:

```bash
chmod 644 /opt/hermes/secrets/firebase-service-account.json
```

The file is ignored by Git. Do not commit it or paste it into an issue.

## 6. Create the environment file

The `.env` file is created on the VPS only. It is ignored by Git and must never
be committed, pasted into an issue, or baked into an image.

```bash
cd /opt/hermes
install -m 600 /dev/null .env
"${EDITOR:-nano}" .env
```

Use these values, replacing every placeholder:

```dotenv
NODE_ENV=production
PORT=3000
ALLOW_DEV_AUTH=false
PERSISTENCE=firestore

FIREBASE_MODE=production
FIREBASE_PROJECT_ID=your-production-project
FIREBASE_DATABASE_URL=https://your-production-project-default-rtdb.asia-southeast1.firebasedatabase.app
GOOGLE_APPLICATION_CREDENTIALS=/run/secrets/firebase_service_account

LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=<livekit-api-key>
LIVEKIT_API_SECRET=<livekit-api-secret>

HERMES_DOMAIN=api.example.com
HERMES_SERVER_IMAGE=ghcr.io/OWNER/REPOSITORY/server:latest
```

Rules for this file:

- `PERSISTENCE=firestore` is required when `FIREBASE_MODE=production`. The
  server refuses to start with production Firebase and in-memory repositories.
- `ALLOW_DEV_AUTH` must be absent or `false`. The server refuses to start when
  it is `true` and `NODE_ENV=production`, and Firebase production mode rejects
  it as well. Never enable it on a public host.
- The service-account JSON is mounted at
  `/run/secrets/firebase_service_account`; `GOOGLE_APPLICATION_CREDENTIALS`
  points at that path. Do not put the private key itself in `.env`.
- `FIREBASE_DATABASE_URL` is required for the Realtime Database queue and
  presence adapter and for the `database` readiness check.
- `HERMES_DOMAIN` and `HERMES_SERVER_IMAGE` are read by Compose. The value
  above names the local build; set it to the published GHCR tag when pulling an
  image. The server ignores unknown variables.
- The Firebase Admin credentials and the LiveKit secret stay on the server. The
  Windows client never receives them.
- `MAX_BODY_BYTES` defaults to `65536`. Leave it at the default; Caddy enforces
  the same 64 KiB limit.

Confirm the permissions:

```bash
stat -c '%a %U:%G %n' .env
```

Expected output:

```text
600 deploy deploy /opt/hermes/.env
```

## 7. Validate and start

```bash
cd /opt/hermes
docker compose config --quiet
docker compose config --services
```

`config --quiet` prints nothing on success. The service list is:

```text
hermes-server
caddy
```

Do not paste the full `docker compose config` output into a ticket; it expands
secrets from `.env`.

Start the stack. Pull the multi-arch GHCR image when available, otherwise build
on the VPS:

```bash
docker compose pull
docker compose up -d
# or, when building locally on the VPS:
docker compose up -d --build
```

Expected output has this shape:

```text
[+] Building ...
[+] Running 3/3
 Network hermes_hermes Created
 Container hermes-hermes-server-1 Started
 Container hermes-caddy-1 Started
```

Check container state:

```bash
docker compose ps
docker inspect --format '{{.State.Health.Status}}' \
  "$(docker compose ps -q hermes-server)"
```

Expected output:

```text
NAME                     IMAGE                 SERVICE        STATUS
hermes-caddy-1           caddy:2-alpine        caddy          Up ...
hermes-hermes-server-1   hermes-server:local   hermes-server  Up ... (healthy)
```

```text
healthy
```

The server writes structured JSON logs at startup:

```bash
docker compose logs --tail=50 hermes-server
```

```text
{"level":"info","message":"server.listening","time":"...","port":3000,"environment":"production"}
```

## 8. Verify the endpoints

```bash
curl -fsS https://api.example.com/health
```

Expected output:

```json
{"status":"ok","service":"hermes-server"}
```

```bash
curl -sS -w '\n%{http_code}\n' https://api.example.com/ready
```

Expected output with `PERSISTENCE=firestore` and valid production Firebase
configuration:

```json
{"status":"ready","service":"hermes-server","checks":{"auth":true,"firestore":true,"database":true,"authVerifier":true}}
200
```

A `503` is a deployment failure, not a Caddy failure. Check
`docker compose logs --tail=200 hermes-server`. Common causes are a missing
`PERSISTENCE=firestore`, a missing `FIREBASE_DATABASE_URL`, or an older image
that predates the Firebase composition. Invalid credentials fail startup before
the listener opens; look for `AUTH_NOT_CONFIGURED` in the log.

Inspect the security headers:

```bash
curl -sS -D - -o /dev/null https://api.example.com/health
```

Expected headers include:

```text
HTTP/2 200
content-security-policy: default-src 'none'; frame-ancestors 'none'
content-type: application/json
permissions-policy: camera=(), microphone=(), geolocation=()
referrer-policy: strict-origin-when-cross-origin
strict-transport-security: max-age=31536000; includeSubDomains
x-content-type-options: nosniff
x-frame-options: DENY
```

Caddy's `reverse_proxy` handles WebSocket upgrades automatically. The realtime
endpoint is `wss://api.example.com/api/v1/realtime/ws`. Prefer the
`Authorization: Bearer` header for the handshake. The server also accepts a
`token` query parameter, but a token in the query string can leak into proxy
logs; Caddy access logging is intentionally not enabled.

## 9. TLS with Caddy

Caddy obtains and renews certificates for `HERMES_DOMAIN` automatically when
DNS and ports 80/443 are correct. Watch the first issuance:

```bash
docker compose logs --tail=100 caddy
```

Expected lines include:

```text
{"level":"info","msg":"using config from file","file":"/etc/caddy/Caddyfile"}
{"level":"info","msg":"serving initial configuration"}
{"level":"info","logger":"tls.obtain","msg":"certificate obtained successfully","identifier":"api.example.com"}
```

Confirm the certificate chain:

```bash
openssl s_client -connect api.example.com:443 -servername api.example.com \
  </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates
```

Expected output names the API host, a public certificate authority, and a
future `notAfter` date:

```text
subject=CN = api.example.com
issuer=C = US, O = Let's Encrypt, CN = ...
notBefore=...
notAfter=...
```

Certificate state lives in the `caddy_data` volume. Keep the volume across
upgrades; deleting it forces reissuance on startup.

## 10. Logs

Server logs are JSON on stdout and are collected by Docker:

```bash
docker compose logs -f --tail=200 hermes-server
```

```text
{"level":"info","message":"http.request.completed","time":"...","requestId":"...","method":"GET","path":"/health","status":200,"durationMs":0.42}
```

Caddy logs:

```bash
docker compose logs -f --tail=200 caddy
```

Docker and system logs:

```bash
journalctl -u docker --since "1 hour ago"
```

Compose caps each container at three 10 MB log files. Host-level logs are under
`/var/lib/docker/containers`. Server logs contain request ids, paths, status,
duration, and user ids; the logger redacts bearer tokens and media is never
logged.

## Next steps

Use [DEPLOY-REFERENCE.md](DEPLOY-REFERENCE.md) for:

- publishing and pulling the GHCR image;
- upgrade and rollback procedures;
- the systemd unit for a non-Docker deployment;
- Firestore, Realtime Database, and configuration backups;
- the Windows client `HERMES_API_URL` build setting;
- certificate, gateway, readiness, and disk troubleshooting;
- the production security checklist.
