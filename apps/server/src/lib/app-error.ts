export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503;

export type ValidationIssue = {
  path: string;
  message: string;
};

export class AppError extends Error {
  status: ErrorStatus;
  code: string;
  details: ValidationIssue[] | undefined;

  constructor(status: ErrorStatus, code: string, message: string, details?: ValidationIssue[]) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
