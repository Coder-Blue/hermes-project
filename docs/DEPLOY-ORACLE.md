# Oracle Cloud Always Free + DuckDNS deployment

This is the concrete free path for the Hermes server: Oracle Cloud Always Free
VM, Docker Compose, Caddy TLS, and a DuckDNS hostname. It assumes the merged
`compose.yaml`, `deploy/Caddyfile`, and `apps/server/Dockerfile`.

## 1. Create the Oracle account

1. Open https://www.oracle.com/cloud/free/.
2. Sign up at https://signup.cloud.oracle.com/.
3. Use a real email, phone, and card for verification.
4. Choose the home region closest to your users. Singapore is the best choice
   for Vietnam. The home region cannot be changed later.
5. Do not upgrade to Pay As You Go unless you intend to pay.

## 2. Create the VM

In the Oracle console:

1. Compute, Instances, Create instance.
2. Name: `hermes-server`.
3. Image: Ubuntu 24.04.
4. Shape:
   - Prefer `VM.Standard.A1.Flex`, 1 OCPU, 6 GB RAM.
   - If ARM capacity is unavailable, use `VM.Standard.E2.1.Micro`, 1 GB RAM.
5. Networking: public subnet, assign a public IPv4 address.
6. Add your SSH public key.
7. Create the instance and download the private key.

Reserve the public IP so it survives restarts.

For the 1 GB AMD shape, add swap after login:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. Open Oracle networking

Edit the VCN security list or network security group ingress rules:

- TCP 22 from your home IP only
- TCP 80 from `0.0.0.0/0`
- TCP 443 from `0.0.0.0/0`

Then open the Ubuntu firewall on the VM:

```bash
sudo apt update
sudo apt install -y iptables-persistent
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

If `ufw` is active, also run `sudo ufw allow 80,443/tcp`.

Do not publish port 3000. Only Caddy exposes 80/443.

## 4. SSH and install Docker

```bash
ssh -i ~/.ssh/hermes ubuntu@YOUR_PUBLIC_IP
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
  ubuntu@YOUR_PUBLIC_IP:/tmp/service-account.json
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
# TURN_URLS=turn:turn.yourdomain.example:3478?transport=udp
# TURN_SECRET=replace-with-the-coturn-shared-secret
# TURN_TTL_SECONDS=300

HERMES_DOMAIN=hermes-yourname.duckdns.org
HERMES_SERVER_IMAGE=ghcr.io/owner/repository/server:latest
```

Use `HERMES_SERVER_IMAGE=hermes-server:local` if you build on the VM instead
of pulling the GHCR image.

## 8. Start the stack

If the GHCR image exists:

```bash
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

## 9. Create DuckDNS

1. Open https://www.duckdns.org.
2. Sign in with GitHub, Google, or another provider.
3. Create a subdomain such as `hermes-yourname`.
4. Set the IP address to the Oracle VM public IP.
5. Save.

Verify from the VM:

```bash
getent hosts hermes-yourname.duckdns.org
```

It must return the public IP.

If the Oracle public IP changes, update DuckDNS. Reserving the Oracle IP avoids
this.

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

## 14. Oracle free-tier caveats

- Always Free ARM capacity is often exhausted. Try another availability domain
  or fall back to the AMD micro shape.
- Oracle may reclaim Always Free compute instances that stay idle for several
  days. A low-traffic API can qualify. Keep an eye on the instance.
- The AMD micro shape has 1 GB RAM. Use swap and consider building the image on
  GitHub instead of on the VM.
- Docker images are published for `linux/amd64` and `linux/arm64`, so both
  shapes can pull the GHCR image.
- The server keeps WebSocket connections and sweep timers alive. Do not move it
  to a serverless free tier that sleeps.

## 15. Update and rollback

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
