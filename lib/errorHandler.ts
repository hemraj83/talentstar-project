import { NextResponse } from "next/server"
import { logError } from "@/lib/logger"

export type ApiSuccess<T> = { success: true } & T
export type ApiFailure = {
  success: false
  error: string
  code?: string
  requestId?: string
}

/** Standard error codes for client handling. */
export const ApiErrorCode = {
  VALIDATION: "VALIDATION",
  RATE_LIMIT: "RATE_LIMIT",
  CONFIG: "CONFIG",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  INTERNAL: "INTERNAL",
} as const

/**
 * Standard JSON error response. Never exposes stack traces to client.
 */
export function jsonError(
  message: string,
  status = 400,
  code?: string,
  init?: { requestId?: string },
): NextResponse<ApiFailure> {
  const body: ApiFailure = {
    success: false,
    error: message,
    ...(code && { code }),
    ...(init?.requestId && { requestId: init.requestId }),
  }
  return NextResponse.json(body, {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

export function jsonSuccess<T extends Record<string, unknown>>(
  data: T,
  status = 200,
  init?: ResponseInit,
): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ success: true, ...data } as ApiSuccess<T>, {
    status,
    ...init,
  })
}

/**
 * Log server errors and return generic message to client.
 * Use for unhandled exceptions in API routes.
 */
export function jsonInternalError(
  err: unknown,
  context: { route?: string; requestId?: string } = {},
): NextResponse<ApiFailure> {
  logError(err, { category: "api", ...context })
  return jsonError("Something went wrong. Please try again.", 500, "INTERNAL", {
    requestId: context.requestId,
  })
}
