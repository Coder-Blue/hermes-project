import type { AppError, ErrorStatus, ValidationIssue } from "../types/runtime.js";

export type { AppError, ErrorStatus, ValidationIssue };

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
