import { logger } from "./logger.ts";
import { AuthError, PostgrestError } from "@supabase/supabase-js";
import type { ErrorHandler } from "hono";

// Only application-defined messages and field errors may reach the client.
export class ApiError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 429 | 500 | 503,
    readonly code: string,
    message: string,
    readonly fields?: Partial<Record<string, string[]>>,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

function publicError(error: Error): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof AuthError) {
    if (error.status === 429) {
      return new ApiError(
        429,
        "RATE_LIMITED",
        "Too many requests. Try again later.",
      );
    }
    if (error.status && error.status >= 400 && error.status < 500) {
      return new ApiError(
        401,
        "UNAUTHORIZED",
        "A verified session is required.",
      );
    }
  }

  if (error instanceof PostgrestError) {
    switch (error.code) {
      case "PT400":
        if (error.message === "INVALID_INVITE_CODE") {
          return new ApiError(
            400,
            "INVALID_INVITE_CODE",
            "This invite code is invalid.",
          );
        }
        return new ApiError(400, "INVALID_INPUT", "Check the entered values.");
      case "23505":
      case "PT409":
        return new ApiError(
          409,
          "CONFLICT",
          "The request conflicts with existing data.",
        );
      case "42501":
        return new ApiError(403, "FORBIDDEN", "Access denied.");
      case "PGRST301":
      case "PGRST303":
        return new ApiError(401, "UNAUTHORIZED", "Sign in to continue.");
    }
  }

  return new ApiError(500, "INTERNAL_ERROR", "Internal server error");
}

export function createErrorHandler(
  resolve: (error: Error) => ApiError = publicError,
): ErrorHandler {
  return (error, c) => {
    const { status, code, message, fields, retryAfter } = resolve(error);
    if (retryAfter !== undefined) c.header("Retry-After", String(retryAfter));
    if (status >= 500) logger.requestFailed(error);
    return c.json({ code, message, fields, retryAfter }, status);
  };
}

export const errorHandler = createErrorHandler();
