# Observability

The server exposes Prometheus metrics at `GET /metrics`. The endpoint contains
only method, normalized route, status, count, and duration buckets. It never
contains request bodies, headers, tokens, SDP, ICE candidates, message text, or
birth dates.

## Metrics

| Metric                                             | Type      | Labels                     |
| -------------------------------------------------- | --------- | -------------------------- |
| `hermes_http_requests_total`                       | counter   | `method`, `route`, `status` |
| `hermes_http_request_duration_seconds_bucket`      | histogram | `method`, `route`, `status`, `le` |
| `hermes_http_request_duration_seconds_sum`         | histogram | `method`, `route`, `status` |
| `hermes_http_request_duration_seconds_count`       | histogram | `method`, `route`, `status` |

Dynamic path ids are replaced with `:id`, so `GET /api/v1/rooms/<id>` is one
series. The registry caps the series count.

## Start the stack

```bash
docker compose -f compose.yaml -f compose.observability.yaml up -d
```

The endpoints bind to localhost only:

- Prometheus: `http://127.0.0.1:9090`
- Grafana: `http://127.0.0.1:3001` with `admin` and
  `GRAFANA_ADMIN_PASSWORD` (default `change-me`; set it in `.env`)

Use an SSH tunnel from a workstation:

```bash
ssh -L 3001:127.0.0.1:3001 -L 9090:127.0.0.1:9090 user@vps
```

The `Hermes server` dashboard is provisioned from
`deploy/grafana/dashboards/hermes.json` and shows request rate by route, p95
latency, 4xx/5xx rate by status and route, and the 5xx count for the selected
range.

## Useful PromQL

```promql
# Request rate by route
sum by (method, route) (rate(hermes_http_requests_total[5m]))

# p95 latency
histogram_quantile(0.95, sum by (le) (rate(hermes_http_request_duration_seconds_bucket[5m])))

# Error code breakdown
sum by (status, route) (rate(hermes_http_requests_total{status=~"4..|5.."}[5m]))
```

Alert on a sustained p95 above the product target, any sustained 5xx rate, and
spikes in `429` or `503` responses. The structured log lines remain the source
for stable error codes; they carry `requestId`, `code`, and `status` only.

## Smoke check

`apps/server` provides a smoke command for local or staging runs:

```powershell
$env:SMOKE_BASE_URL = "https://api.example.com"
$env:SMOKE_TOKEN = "<Firebase ID token or dev-uid token>"
pnpm --dir apps/server smoke
```

It checks health, readiness, session bootstrap, age verification, profile read
and patch, friends, presence, conversations, room create/get/end, and queue
join/leave. It prints a JSON summary and never prints the token. A local run
against dev auth produced 14 checks and 0 failures.
