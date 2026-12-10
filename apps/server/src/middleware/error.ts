import type { ErrorHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import * as v from "valibot";

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

interface ErrorResponseBody {
  readonly error: {
    readonly code: string;
    readonly message: string;
    requestId?: string;
    details?: readonly ValidationIssue[];
  };
}

/**
 * Structured HTTP error for domain and route handlers.
 */
export class HttpError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;
  readonly details?: readonly ValidationIssue[];

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    details?: readonly ValidationIssue[],
  ) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Global Hono error handler returning consistent JSON error responses.
 */
export const errorHandler: ErrorHandler = (err, c) => {
  const parsedRequestId = v.safeParse(v.string(), c.get("requestId"));

  const requestId = parsedRequestId.success ? parsedRequestId.output : undefined;

  if (err instanceof HttpError) {
    const body: ErrorResponseBody = {
      error: {
        code: err.code,
        message: err.message,
      },
    };

    if (requestId !== undefined) {
      body.error.requestId = requestId;
    }

    if (err.details !== undefined) {
      body.error.details = err.details;
    }

    return c.json(body, err.status);
  }

  console.error("Unhandled server error:", { requestId, err });

  const body: ErrorResponseBody = {
    error: {
      code: "INTERNAL_ERROR",
      message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.",
    },
  };

  if (requestId !== undefined) {
    body.error.requestId = requestId;
  }

  return c.json(body, 500);
};
