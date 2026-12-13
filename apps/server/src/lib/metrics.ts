import type { MetricsRegistry } from "../types/runtime.js";

export type { MetricsRegistry };

type MetricValue = {
  count: number;
  durationSumMs: number;
  buckets: number[];
};

const DEFAULT_MAX_SERIES = 1_000;

const DURATION_BUCKETS_MS = [10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000];

function escapeLabel(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll('"', '\\"');
}

export function createMetricsRegistry(maxSeries: number = DEFAULT_MAX_SERIES): MetricsRegistry {
  const series = new Map<string, MetricValue>();
  const safeMax = Math.max(1, Math.trunc(maxSeries));

  return {
    record(method, route, status, durationMs) {
      const normalizedMethod = method.trim().toUpperCase().slice(0, 16) || "UNKNOWN";
      const normalizedRoute = route.trim().slice(0, 200) || "/";
      const key = `${normalizedMethod}\u0000${normalizedRoute}\u0000${status}`;

      if (!series.has(key) && series.size >= safeMax) {
        return;
      }

      const current = series.get(key) ?? {
        count: 0,
        durationSumMs: 0,
        buckets: DURATION_BUCKETS_MS.map(() => 0),
      };

      current.count += 1;
      current.durationSumMs += Math.max(0, durationMs);

      for (const [index, bucketMs] of DURATION_BUCKETS_MS.entries()) {
        if (durationMs <= bucketMs) {
          current.buckets[index] = (current.buckets[index] ?? 0) + 1;
        }
      }

      series.set(key, current);
    },

    render() {
      const lines: string[] = [
        "# HELP hermes_http_requests_total Total HTTP requests handled by the server.",
        "# TYPE hermes_http_requests_total counter",
        "# HELP hermes_http_request_duration_seconds HTTP request duration in seconds.",
        "# TYPE hermes_http_request_duration_seconds histogram",
      ];

      const entries = [...series.entries()].toSorted(([left], [right]) =>
        left.localeCompare(right),
      );

      for (const [key, value] of entries) {
        const [method = "UNKNOWN", route = "/", status = "0"] = key.split("\u0000");
        const labels = `method="${escapeLabel(method)}",route="${escapeLabel(route)}",status="${escapeLabel(status)}"`;

        lines.push(`hermes_http_requests_total{${labels}} ${value.count}`);

        for (const [index, bucketMs] of DURATION_BUCKETS_MS.entries()) {
          lines.push(
            `hermes_http_request_duration_seconds_bucket{${labels},le="${(bucketMs / 1000).toString()}"} ${value.buckets[index] ?? 0}`,
          );
        }

        lines.push(
          `hermes_http_request_duration_seconds_bucket{${labels},le="+Inf"} ${value.count}`,
        );
        lines.push(
          `hermes_http_request_duration_seconds_sum{${labels}} ${(
            value.durationSumMs / 1000
          ).toFixed(6)}`,
        );
        lines.push(`hermes_http_request_duration_seconds_count{${labels}} ${value.count}`);
      }

      return `${lines.join("\n")}\n`;
    },

    size() {
      return series.size;
    },

    reset() {
      series.clear();
    },
  };
}
