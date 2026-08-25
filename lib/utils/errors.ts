/**
 * Error Handling Utilities
 *
 * Provides consistent error response formatting for API routes.
 */

import { NextResponse } from "next/server";

/**
 * Standard API error response shape.
 */
export interface ApiError {
  error: string;
  details?: string;
  code?: string;
}

/**
 * Create a standardized error response.
 */
export function errorResponse(
  message: string,
  status: number = 500,
  details?: string
): NextResponse<ApiError> {
  return NextResponse.json(
    {
      error: message,
      ...(details && { details }),
    },
    { status }
  );
}

/**
 * Create a 400 Bad Request response.
 */
export function badRequest(message: string, details?: string) {
  return errorResponse(message, 400, details);
}

/**
 * Create a 404 Not Found response.
 */
export function notFound(message: string = "Resource not found") {
  return errorResponse(message, 404);
}

/**
 * Create a 500 Internal Server Error response.
 * Logs the error to console for debugging.
 */
export function serverError(error: unknown, context?: string) {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(`[GAPAS Error]${context ? ` [${context}]` : ""}:`, error);
  return errorResponse("Internal server error", 500, message);
}
