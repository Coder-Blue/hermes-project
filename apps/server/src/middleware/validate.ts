import type { Context } from "hono";
import * as v from "valibot";
import { HttpError, type ValidationIssue } from "./error.js";

function formatIssuePath(path: readonly v.IssuePathItem[] | undefined): string {
  if (!path || path.length === 0) {
    return "body";
  }

  return path.map((segment) => String(segment.key)).join(".");
}

/**
 * Parses and validates a JSON request body against a Valibot schema.
 * Throws HttpError(400) on invalid JSON or schema validation failure.
 */
export async function parseJsonBody<TSchema extends v.GenericSchema<unknown, unknown>>(
  c: Context,
  schema: TSchema,
): Promise<v.InferOutput<TSchema>> {
  let raw: unknown;

  try {
    raw = await c.req.json();
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Dữ liệu JSON không hợp lệ.");
  }

  const result = v.safeParse(schema, raw);

  if (!result.success) {
    const details: readonly ValidationIssue[] = result.issues.map((issue) => ({
      path: formatIssuePath(issue.path),
      message: issue.message,
    }));

    throw new HttpError(400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", details);
  }

  return result.output;
}
