# coturn on the Azure VM

This runbook adds a TURN server for the 1:1 Spark and direct-call path. LiveKit
Rooms use LiveKit's own media path and do not need this coturn instance.

The server issues short-lived TURN credentials from `GET /api/v1/realtime/ice`
using the coturn REST secret. The client never receives the secret.

## 1. Prerequisites

- The Azure VM from [DEPLOY-AZURE.md](DEPLOY-AZURE.md).
- The VM public IP, allocated as static.
- A DNS name that resolves to that IP. The existing Hermes DuckDNS hostname
  works, or create a second DuckDNS name such as `hermes-turn`.
- A random secret of at least 32 characters.

Get the addresses on the VM:

```bash
PUBLIC_IP=$(curl -4 -fsS https://ifconfig.me)
PRIVATE_IP=$(ip -4 -o addr show scope global | awk 'NR==1 {split($4, a, "/"); print a[1]}')
echo "$PUBLIC_IP / $PRIVATE_IP"
```

Generate the secret on your workstation and keep it out of Git:

```bash
openssl rand -hex 32
```

## 2. Open Azure NSG ports

In the Azure portal, VM, Networking, add inbound rules:

| Priority | Name             | Protocol | Destination ports     | Source |
| -------- | ---------------- | -------- | --------------------- | ------ |
| 1010     | Allow-Turn-Udp   | UDP      | `3478,49160-49200`    | Any    |
| 1011     | Allow-Turn-Tcp   | TCP      | `3478`                | Any    |
| 1012     | Allow-Turns-Tcp  | TCP      | `5349` (TLS only)     | Any    |

Azure CLI equivalent. Replace the resource group and NSG name if yours differ:

```bash
az network nsg rule create -g hermes-rg --nsg-name hermes-serverNSG \
  -n Allow-Turn-Udp --priority 1010 --direction Inbound --access Allow \
  --protocol Udp --source-address-prefixes '*' --source-port-ranges '*' \
  --destination-address-prefixes '*' --destination-port-ranges 3478 49160-49200

az network nsg rule create -g hermes-rg --nsg-name hermes-serverNSG \
  -n Allow-Turn-Tcp --priority 1011 --direction Inbound --access Allow \
  --protocol Tcp --source-address-prefixes '*' --source-port-ranges '*' \
  --destination-address-prefixes '*' --destination-port-ranges 3478

# Only if you enable TURN over TLS.
az network nsg rule create -g hermes-rg --nsg-name hermes-serverNSG \
  -n Allow-Turns-Tcp --priority 1012 --direction Inbound --access Allow \
  --protocol Tcp --source-address-prefixes '*' --source-port-ranges '*' \
  --destination-address-prefixes '*' --destination-port-ranges 5349
```

If `ufw` is active on the VM:

```bash
sudo ufw allow 3478/udp
sudo ufw allow 3478/tcp
sudo ufw allow 49160:49200/udp
# TLS only:
sudo ufw allow 5349/tcp
```

Do not open port 3000.

## 3. Install coturn

```bash
sudo apt update
sudo apt install -y coturn
sudo sed -i 's/^#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn
grep TURNSERVER_ENABLED /etc/default/coturn
```

If the line is still commented or missing, edit `/etc/default/coturn` and set:

```dotenv
TURNSERVER_ENABLED=1
```

## 4. Configure coturn

From the repository on the VM:

```bash
sudo cp deploy/turnserver.conf.example /etc/turnserver.conf
sudo nano /etc/turnserver.conf
```

Replace:

- `REPLACE_WITH_TURN_SECRET` with the secret from step 1.
- `AZURE_PUBLIC_IP` with `PUBLIC_IP`.
- `AZURE_PRIVATE_IP` with `PRIVATE_IP`.
- `turn.example.com` with the TURN hostname.

The important values are:

```ini
listening-port=3478
fingerprint
use-auth-secret
static-auth-secret=REPLACE_WITH_TURN_SECRET
realm=hermes
server-name=turn.example.com
external-ip=AZURE_PUBLIC_IP/AZURE_PRIVATE_IP
min-port=49160
max-port=49200
no-cli
no-multicast-peers
no-loopback-peers
stale-nonce=600
```

`external-ip` must contain both addresses because Azure gives the VM a private
NIC address and maps the static public IP at the platform edge.

Start and check it:

```bash
sudo systemctl enable --now coturn
sudo systemctl status coturn --no-pager
sudo journalctl -u coturn -n 50 --no-pager
sudo ss -lunpt | grep -E '3478|5349'
```

## 5. Configure Hermes

Add these to `/opt/hermes/.env`:

```dotenv
TURN_URLS=turn:hermes-yourname.duckdns.org:3478?transport=udp
TURN_SECRET=the-same-secret-as-coturn
TURN_TTL_SECONDS=300
STUN_URLS=stun:stun.l.google.com:19302
```

For TLS TURN, use:

```dotenv
TURN_URLS=turn:hermes-yourname.duckdns.org:3478?transport=udp,turns:hermes-yourname.duckdns.org:5349
```

Restart the API so it picks up the settings:

```bash
cd /opt/hermes
docker compose up -d hermes-server
docker compose logs --tail=50 hermes-server
```

Check that the authenticated endpoint returns a TURN entry with a username and
credential. Use a real Firebase ID token or a dev token only on a local server:

```bash
curl -fsS -H "Authorization: Bearer $TOKEN" \
  https://hermes-yourname.duckdns.org/api/v1/realtime/ice
```

Expected shape:

```json
{
  "iceServers": [
    { "urls": ["stun:stun.l.google.com:19302"] },
    {
      "urls": ["turn:hermes-yourname.duckdns.org:3478?transport=udp"],
      "username": "1767225900:USER_ID",
      "credential": "base64-hmac"
    }
  ],
  "ttlSeconds": 300,
  "expiresAt": "2026-01-01T00:05:00.000Z"
}
```

## 6. Test TURN directly

Install the coturn test client if it is not already present:

```bash
sudo apt install -y coturn
```

Take `username` and `credential` from the `/api/v1/realtime/ice` response and
run:

```bash
turnutils_uclient -v \
  -u "1767225900:USER_ID" \
  -w "base64-hmac" \
  -p 3478 \
  hermes-yourname.duckdns.org
```

Look for a successful allocation in the output and in:

```bash
sudo journalctl -u coturn -f
```

To force the application through TURN for a test, temporarily set a broken STUN
entry on the API, restart it, start a two-user 1:1 call, and watch coturn log an
allocation:

```dotenv
STUN_URLS=stun:127.0.0.1:9
```

Restore the real STUN entry after the test.

## 7. Optional: TURN over TLS

TLS TURN helps on networks that block UDP. Use a separate DuckDNS name for TURN
because Caddy already owns ports 80 and 443 for the Hermes hostname.

```bash
curl https://get.acme.sh | sh -s email=you@example.com
export DuckDNS_Token=your-duckdns-token
~/.acme.sh/acme.sh --issue --dns dns_duckdns -d hermes-turn.duckdns.org

sudo mkdir -p /etc/coturn/certs
~/.acme.sh/acme.sh --install-cert -d hermes-turn.duckdns.org \
  --fullchain-file /etc/coturn/certs/fullchain.pem \
  --key-file /etc/coturn/certs/privkey.pem \
  --reloadcmd "systemctl restart coturn"
sudo chown -R turnserver:turnserver /etc/coturn/certs
sudo chmod 640 /etc/coturn/certs/*.pem
```

Uncomment and set in `/etc/turnserver.conf`:

```ini
tls-listening-port=5349
cert=/etc/coturn/certs/fullchain.pem
pkey=/etc/coturn/certs/privkey.pem
```

Restart coturn and add `turns:hermes-turn.duckdns.org:5349` to `TURN_URLS`.

## 8. Troubleshooting

- **No allocation:** check the NSG rules, `ufw`, and the relay range.
- **Allocation succeeds but media fails:** verify `external-ip` uses
  `public/private` and that the public IP is static.
- **401 or 438 from coturn:** the TURN secret in `/etc/turnserver.conf` differs
  from `TURN_SECRET` in `.env`, or the clock is wrong.
- **Works on Wi-Fi, fails on mobile:** enable TURN over TLS and include `turns:`
  in `TURN_URLS`.
- **Port conflict:** only Caddy owns 80/443. coturn owns 3478, 5349, and the
  relay range.
- **Secret hygiene:** never commit `TURN_SECRET` or the coturn configuration
  with the real secret. Rotate it if it leaks.

## 9. Rollback

Stop coturn and remove the TURN variables:

```bash
sudo systemctl disable --now coturn
```

Remove `TURN_URLS` and `TURN_SECRET` from `.env`, then restart the API. The
server falls back to STUN-only.
