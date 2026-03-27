/**
 * Centralized logging for TalentStar.
 * Structured JSON output for production debugging.
 */

export type LogContext = Record<string, unknown>

export type LogCategory = "api" | "transaction" | "json" | "general" | "ledger"

function formatPayload(
  level: "error" | "info",
  category: LogCategory,
  message: string,
  context?: LogContext,
  stack?: string,
): string {
  const payload = {
    ts: new Date().toISOString(),
    level,
    category,
    message,
    ...(stack && { stack }),
    ...(context && Object.keys(context).length > 0 && { context }),
  }
  return JSON.stringify(payload)
}

/**
 * Log errors with context. Use for API failures, transaction errors, JSON failures.
 */
export function logError(
  error: unknown,
  context?: LogContext & { category?: LogCategory },
): void {
  const category = context?.category ?? "general"
  const { category: _, ...rest } = context ?? {}
  const ctx = Object.keys(rest ?? {}).length > 0 ? rest : undefined

  const err = error instanceof Error ? error : new Error(String(error))
  const output = formatPayload(
    "error",
    category,
    err.message,
    ctx,
    err.stack,
  )
  console.error(output)
}

/**
 * Log info for debugging. Use for significant events (e.g. transaction start).
 */
export function logInfo(
  message: string,
  context?: LogContext & { category?: LogCategory },
): void {
  const category = context?.category ?? "general"
  const { category: _, ...rest } = context ?? {}
  const ctx = Object.keys(rest ?? {}).length > 0 ? rest : undefined

  const output = formatPayload("info", category, message, ctx)
  console.log(output)
}
