import type { ErrorHandler, NotFoundHandler } from "hono";
import { type AppContext, type AppEnv, getRequestId } from "../context/app-context.js";
import { type ValidationIssue, isAppError } from "../lib/app-error.js";
import { logger } from "../lib/logger.js";

export type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: ValidationIssue[];
  };
};

function errorBody(
  c: AppContext,
  code: string,
  message: string,
  details?: ValidationIssue[],
): ErrorResponseBody {
  const body: ErrorResponseBody = {
    error: {
      code,
      message,
      requestId: getRequestId(c),
    },
  };

  if (details !== undefined) {
    return { error: { ...body.error, details } };
  }

  return body;
}

export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  const requestId = getRequestId(c);

  if (isAppError(err)) {
    logger.warn("http.request.rejected", {
      requestId,
      code: err.code,
      status: err.status,
    });

    return c.json(errorBody(c, err.code, err.message, err.details), err.status);
  }

  logger.error("http.request.failed", { requestId, error: err });

  return c.json(
    errorBody(c, "INTERNAL_ERROR", "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau."),
    500,
  );
};

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) => {
  return c.json(errorBody(c, "NOT_FOUND", "Không tìm thấy tài nguyên yêu cầu."), 404);
};
