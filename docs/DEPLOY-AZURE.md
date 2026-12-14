# Azure + DuckDNS deployment

> Vercel is the primary deployment path. This Azure runbook is kept as a
> rollback and self-hosted option; see [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md).

This is the concrete path for the Hermes server: an Azure Linux VM, Docker
Compose, Caddy TLS, and a DuckDNS hostname. It assumes the merged
`compose.yaml`, `deploy/Caddyfile`, and `apps/server/Dockerfile`.

The free Azure account and Azure for Students both start with credit rather
than an unlimited free VM. Check the current offer before creating resources.

## 1. Create the Azure account

1. Open https://azure.microsoft.com/free/ for a personal account, or
   https://azure.microsoft.com/free/students/ for a student account.
2. Complete identity verification. A card may be required for the personal
   free account.
3. Choose the subscription you want to use.
4. Do not add paid services while following this runbook.

## 2. Create the VM

In the Azure portal:

1. Virtual machines, Create, Azure virtual machine.
2. Resource group: create `hermes-rg`.
3. Name: `hermes-server`.
4. Region: Southeast Asia, or the region closest to your users.
5. Image: Ubuntu 24.04 LTS x64.
6. Size:
   - `Standard_B1s` (1 vCPU, 1 GiB RAM) is the cheapest option and is covered
     by the free-account B-series allowance while it lasts.
   - `Standard_B2s` (2 vCPU, 4 GiB RAM) is recommended if you build images on
     the VM instead of pulling from GHCR.
7. Authentication: SSH public key. Use `azureuser` as the username and create
   or reuse a key pair.
8. Inbound ports: allow SSH 22, HTTP 80, and HTTPS 443.
9. OS disk: Standard SSD, 30 GiB, delete with the VM.
10. Public IP: create a new Standard public IP with static assignment.
11. Review and create.

A static public IP survives a stop and deallocate, so DuckDNS does not need to
change when the VM restarts.

For the 1 GiB B1s shape, add swap after login:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. Open Azure networking

The VM network security group is the firewall. In the VM, Networking, add
inbound port rules:

- TCP 22 from your home IP only
- TCP 80 from Any
- TCP 443 from Any

If you want the 1:1 TURN fallback, also open UDP `3478` and the relay range
`49160-49200`, plus TCP `3478` and optionally `5349` for TURN over TLS. See
[TURN-AZURE.md](TURN-AZURE.md). LiveKit Rooms use LiveKit's own media path.

Remove any broader SSH rule that the portal created.

Do not publish port 3000. Only Caddy exposes 80 and 443.

The Ubuntu image can also run `ufw`. If it is active, allow SSH before enabling
the web ports:

```bash
sudo ufw allow from YOUR_HOME_IP to any port 22 proto tcp
sudo ufw allow 80,443/tcp
sudo ufw status
```

## 4. SSH and install Docker

```bash
ssh -i ~/.ssh/hermes azureuser@YOUR_PUBLIC_IP
sudo apt update
sudo apt upgrade -y
```

Install Docker from the official repository:

```bash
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
sudo usermod -aG docker "$USER"
```

Log out and back in, then verify:

```bash
docker --version
docker compose version
```

## 5. Clone the repository

```bash
sudo mkdir -p /opt/hermes
sudo chown "$USER":"$USER" /opt/hermes
git clone https://github.com/OWNER/REPOSITORY.git /opt/hermes
cd /opt/hermes
git checkout main
```

## 6. Create the Firebase secret

Download a Firebase service-account JSON from Firebase Console, Project
settings, Service accounts, Generate new private key.

From your workstation:

```bash
scp -i ~/.ssh/hermes service-account.json \
  azureuser@YOUR_PUBLIC_IP:/tmp/service-account.json
```

On the VM:

```bash
cd /opt/hermes
mkdir -p secrets
chmod 700 secrets
mv /tmp/service-account.json secrets/firebase-service-account.json
chmod 644 secrets/firebase-service-account.json
```

`secrets/` is ignored by Git.

## 7. Create `.env`

```bash
cd /opt/hermes
install -m 600 /dev/null .env
nano .env
```

Use:

```dotenv
NODE_ENV=production
PORT=3000
ALLOW_DEV_AUTH=false
PERSISTENCE=firestore

FIREBASE_MODE=production
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_DATABASE_URL=https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app
GOOGLE_APPLICATION_CREDENTIALS=/run/secrets/firebase_service_account

LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your-livekit-key
LIVEKIT_API_SECRET=your-livekit-secret

# Optional: short-lived TURN credentials. Requires a coturn server.
# Follow docs/TURN-AZURE.md, then set these values.
# TURN_URLS=turn:hermes-yourname.duckdns.org:3478?transport=udp
# TURN_SECRET=replace-with-the-coturn-shared-secret
# TURN_TTL_SECONDS=300

HERMES_DOMAIN=hermes-yourname.duckdns.org
HERMES_SERVER_IMAGE=ghcr.io/owner/repository/server:latest
```

Use `HERMES_SERVER_IMAGE=hermes-server:local` if you build on the VM instead
of pulling the GHCR image.

## 8. Create DuckDNS

1. Open https://www.duckdns.org.
2. Sign in with GitHub, Google, or another provider.
3. Create a subdomain such as `hermes-yourname`.
4. Set the IP address to the Azure VM public IP.
5. Save.

Verify from the VM:

```bash
getent hosts hermes-yourname.duckdns.org
```

It must return the public IP. If the public IP was created as dynamic, update
DuckDNS whenever Azure changes it; a static public IP avoids that.

## 9. Start the stack

If the GHCR image exists:

```bash
cd /opt/hermes
docker compose pull
docker compose up -d
```

Otherwise build on the VM:

```bash
docker compose up -d --build
```

Check:

```bash
docker compose ps
docker compose logs --tail=50 hermes-server
```

The server log should contain `server.listening` on port 3000.

## 10. Start Caddy and TLS

The Caddyfile reads `HERMES_DOMAIN` from `.env` through Compose:

```bash
docker compose up -d caddy
docker compose logs --tail=100 caddy
```

Look for `certificate obtained successfully`. Then verify from your workstation:

```bash
curl -fsS https://hermes-yourname.duckdns.org/health
curl -sS -w '\n%{http_code}\n' https://hermes-yourname.duckdns.org/ready
```

Expected:

```json
{"status":"ok","service":"hermes-server"}
{"status":"ready","service":"hermes-server","checks":{"auth":true,"firestore":true,"database":true,"authVerifier":true}}
200
```

`/metrics` returns 404 through Caddy by design.

## 11. Deploy Firebase rules and indexes

From your workstation, in the repository:

```bash
pnpm exec firebase login
pnpm exec firebase deploy --project YOUR_PROJECT_ID \
  --only firestore:rules,firestore:indexes,database
```

Enable Email/Password in Firebase Authentication.

## 12. Run the smoke check

Get a Firebase ID token for a test account, then from the repository:

```bash
SMOKE_BASE_URL=https://hermes-yourname.duckdns.org \
SMOKE_TOKEN=YOUR_FIREBASE_ID_TOKEN \
pnpm --dir apps/server smoke
```

Expected: 14 checks, 0 failures. Do not commit or paste the token.

## 13. Configure the client release

In GitHub repository Variables:

- `HERMES_API_URL=https://hermes-yourname.duckdns.org`
- `HERMES_AUTH_MODE=firebase`
- `HERMES_FIREBASE_API_KEY=your Firebase web API key`

Then tag `v1.0.0` after the smoke passes.

## 14. TURN for 1:1 calls

LiveKit covers group Rooms, but 1:1 Sparks and direct calls are peer-to-peer.
They need coturn when STUN cannot traverse both networks.

Follow [TURN-AZURE.md](TURN-AZURE.md) on the same VM. It covers:

- Azure NSG ports `3478/udp`, `3478/tcp`, and `49160-49200/udp`;
- coturn installation and `external-ip=public/private` configuration;
- the shared `TURN_SECRET`, `TURN_URLS`, and `TURN_TTL_SECONDS` values;
- direct TURN testing and optional TURN over TLS.

Do not put the TURN secret in Git.

## 15. Azure cost and capacity caveats

- The personal free account includes credit and a limited set of free services.
  The B1s allowance is time-limited; check the subscription after the trial.
- Azure for Students provides credit for a limited period, not a permanent free
  VM.
- Stop and deallocate the VM when you do not need it. A static public IP can
  still incur a small charge while the VM is stopped.
- The B1s shape has 1 GiB RAM. Add swap and pull the GHCR image instead of
  building a Node image on the VM.
- Docker images are published for `linux/amd64` and `linux/arm64`. The usual
  Azure B-series VM is x64 and pulls the amd64 image.
- The server keeps WebSocket connections and sweep timers alive. Do not move it
  to a serverless tier that sleeps.

## 16. Update and rollback

```bash
cd /opt/hermes
git pull --ff-only
docker compose pull
docker compose up -d
docker compose ps
```

If a release is bad, set `HERMES_SERVER_IMAGE` to the previous version tag and
run `docker compose up -d`. Firestore data is managed by Firebase, not by the
container.
