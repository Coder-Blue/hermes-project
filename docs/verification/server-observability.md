# Server observability and smoke verification

Date: 2026-12-13

Branch: `feat/server-observability` (stacked on `feat/server-firestore-composition`)

## What changed

- `GET /metrics` exposes Prometheus counters and duration histograms without
  request bodies, headers, tokens, SDP, ICE candidates, message text, or birth
  dates.
- Dynamic path ids normalize to `:id`, so route labels stay bounded.
- The metrics registry caps the number of series.
- `pnpm --dir apps/server smoke` checks a running server through the public API.
- `compose.observability.yaml`, a Prometheus scrape config, and a provisioned
  Grafana dashboard add optional latency and error-code dashboards.
- `docs/OBSERVABILITY.md` records the metrics, PromQL, SSH tunnel, and alerting
  guidance.

## Test evidence

```text
pnpm --dir apps/server test
Test Files  77 passed (77)
Tests       515 passed (515)
```

New metrics tests cover counter aggregation, histogram buckets, bounded labels,
label escaping, the series cap, and the absence of tokens or headers.

## Static gate and build

```text
pnpm quality
Line budget: OK (390 owned files at or below 500 lines)
Emoji audit: OK (414 text files scanned)
EXIT 0

pnpm --dir apps/server build
tsc -p tsconfig.json
EXIT 0
```

## Live smoke run

The dev server ran on port 3100 with `NODE_ENV=development` and
`ALLOW_DEV_AUTH=true`. The smoke command used the dev token `dev-smoke`:

```text
pnpm --dir apps/server smoke
health 200, ready 200
auth.session 200, auth.verify-age 200
profile.get 200, profile.patch 200
friends.list 200, friends.presence 200
conversations.list 200
rooms.create 201, rooms.get 200, rooms.end 200
spark.queue.join 200, spark.queue.leave 200
passed: 14, failed: 0
```

The corresponding request logs contain only request ids, paths, statuses,
durations, and the `smoke` user id. No token, body, or birth date appears.

`GET /metrics` returned bounded labels and histogram buckets:

```text
hermes_http_requests_total{method="DELETE",route="/api/v1/spark/queue",status="200"} 1
hermes_http_request_duration_seconds_bucket{method="DELETE",route="/api/v1/spark/queue",status="200",le="0.01"} 1
hermes_http_request_duration_seconds_bucket{method="DELETE",route="/api/v1/spark/queue",status="200",le="0.025"} 1
hermes_http_request_duration_seconds_bucket{method="GET",route="/api/v1/rooms/:id",status="200",le="0.05"} 1
```

## Unverified

- The Grafana container, Prometheus container, and dashboard rendering were not
  started locally because Docker is not installed on this host. The dashboard
  JSON, scrape config, and overlay are validated by inspection only.
- A staging smoke run needs a Firebase ID token and a reachable staging URL;
  both are deployment environment inputs, not repository files.
