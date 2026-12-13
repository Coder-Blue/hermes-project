import * as v from "valibot";
import type { AppContext } from "../context/app-context.js";
import { type ValidationIssue, appError } from "../lib/app-error.js";
import { IdempotencyKeySchema } from "../schemas/idempotency.schema.js";
import { isJsonMediaType } from "./request-hardening.js";

type Schema = v.GenericSchema<unknown, unknown>;

function messageEntries(types: string[], message: string): [string, string][] {
  return types.map((type) => [type, message]);
}

const MESSAGES_BY_ISSUE_TYPE = new Map<string, string>([
  ["strict_object", "Dữ liệu chứa trường không được phép."],
  ...messageEntries(
    [
      "string",
      "number",
      "boolean",
      "bigint",
      "symbol",
      "array",
      "object",
      "tuple",
      "record",
      "map",
      "set",
      "date",
      "blob",
      "file",
      "function",
      "promise",
    ],
    "Kiểu dữ liệu không hợp lệ.",
  ),
  ...messageEntries(
    [
      "min_length",
      "min_value",
      "min_size",
      "min_bytes",
      "min_entries",
      "min_words",
      "non_empty",
      "length",
    ],
    "Giá trị quá ngắn hoặc quá nhỏ.",
  ),
  ...messageEntries(
    ["max_length", "max_value", "max_size", "max_bytes", "max_entries", "max_words"],
    "Giá trị quá dài hoặc quá lớn.",
  ),
  ...messageEntries(
    ["regex", "email", "url", "uuid", "iso_date", "iso_date_time", "iso_time", "iso_timestamp"],
    "Định dạng không hợp lệ.",
  ),
  ...messageEntries(["picklist", "literal", "enum", "value", "values"], "Giá trị không hợp lệ."),
]);

function vietnameseIssueMessage(issue: v.BaseIssue<unknown>): string {
  return MESSAGES_BY_ISSUE_TYPE.get(issue.type) ?? "Dữ liệu không hợp lệ.";
}

v.setGlobalMessage(vietnameseIssueMessage);

function formatIssuePath(root: string, path: v.IssuePathItem[] | undefined): string {
  if (path === undefined || path.length === 0) {
    return root;
  }

  const segments = path.map((segment) => String(segment.key));

  return [root, ...segments].join(".");
}

function toValidationIssues(issues: v.BaseIssue<unknown>[], root: string): ValidationIssue[] {
  return issues.map((issue) => ({
    path: formatIssuePath(root, issue.path),
    message: issue.message,
  }));
}

export async function parseJsonBody<TSchema extends Schema>(
  c: AppContext,
  schema: TSchema,
): Promise<v.InferOutput<TSchema>> {
  if (!isJsonMediaType(c.req.header("Content-Type"))) {
    throw appError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Yêu cầu bắt buộc phải có header Content-Type: application/json.",
    );
  }

  let raw: unknown;

  try {
    raw = await c.req.json();
  } catch {
    throw appError(400, "INVALID_JSON", "Dữ liệu JSON không hợp lệ.");
  }

  const result = v.safeParse(schema, raw);

  if (!result.success) {
    throw appError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu đầu vào không hợp lệ.",
      toValidationIssues(result.issues, "body"),
    );
  }

  return result.output;
}

export function parseParams<TSchema extends Schema>(
  c: AppContext,
  schema: TSchema,
): v.InferOutput<TSchema> {
  const result = v.safeParse(schema, c.req.param());

  if (!result.success) {
    throw appError(
      400,
      "INVALID_PATH_PARAMETER",
      "Tham số đường dẫn không hợp lệ.",
      toValidationIssues(result.issues, "params"),
    );
  }

  return result.output;
}

export function parseQuery<TSchema extends Schema>(
  c: AppContext,
  schema: TSchema,
): v.InferOutput<TSchema> {
  const result = v.safeParse(schema, c.req.query());

  if (!result.success) {
    throw appError(
      400,
      "INVALID_QUERY",
      "Tham số truy vấn không hợp lệ.",
      toValidationIssues(result.issues, "query"),
    );
  }

  return result.output;
}

export function requireIdempotencyKey(c: AppContext): string {
  const headerValue = c.req.header("Idempotency-Key");

  if (headerValue === undefined) {
    throw appError(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "Yêu cầu này bắt buộc có header Idempotency-Key.",
    );
  }

  const result = v.safeParse(IdempotencyKeySchema, headerValue);

  if (!result.success) {
    throw appError(
      400,
      "VALIDATION_ERROR",
      "Header Idempotency-Key không hợp lệ.",
      toValidationIssues(result.issues, "headers.idempotency-key"),
    );
  }

  return result.output;
}
