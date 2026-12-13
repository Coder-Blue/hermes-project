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

Every path segment that is not a known static route segment is replaced with
`:id`, so `GET /api/v1/rooms/<id>` is one series and arbitrary short ids cannot
create new labels. The registry caps the series count.

`/metrics` is meant for an internal scraper. Do not publish it through the
public reverse proxy without an access rule.

## Dashboards

A Grafana/Prometheus deployment is not included. The dashboard and alerting
work is deferred until VPS hosting and a monitoring backend are chosen. The
metrics above are ready for Prometheus when that happens:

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

The staging run is blocked until VPS hosting and a staging Firebase ID token
are available. Record that run in `docs/VERIFICATION.md` when it happens.
