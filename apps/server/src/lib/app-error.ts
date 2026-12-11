export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503;

export type ValidationIssue = {
  path: string;
  message: string;
};

export type AppError = Error & {
  status: ErrorStatus;
  code: string;
  details: ValidationIssue[] | undefined;
};

export function appError(
  status: ErrorStatus,
  code: string,
  message: string,
  details?: ValidationIssue[],
): AppError {
  return Object.assign(new Error(message), {
    name: "AppError" as const,
    status,
    code,
    details,
  });
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof Error && error.name === "AppError";
}
