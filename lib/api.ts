import { NextResponse } from "next/server"
import { logError } from "@/lib/logger"

export type ApiLogContext = {
  route?: string
  message?: string
  stack?: string
  [key: string]: unknown
}

/**
 * Standardized API error response (legacy compatibility).
 * Prefer jsonError from @/lib/errorHandler for new routes.
 */
export function apiError(message: string, status = 400) {
  return NextResponse.json(
    { success: false, error: message },
    {
      status,
      headers: { "Content-Type": "application/json" },
    },
  )
}

/**
 * Structured error logging for API routes.
 * Uses centralized logger for production debugging.
 */
export function logApiError(error: unknown, context?: ApiLogContext) {
  logError(error, { ...context, category: "api" })
}

/** Client feed helpers (SWR-ready). Re-exported from feedData. */
export {
  fetchVideos,
  fetchTrending,
  fetchLive,
} from "@/lib/feedData"
