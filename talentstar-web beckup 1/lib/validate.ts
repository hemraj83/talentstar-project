/**
 * Strict validation layer for APIs.
 * Prevents runtime crashes due to bad input.
 */

const USER_ID_MAX_LEN = 128
const LIVE_ID_MAX_LEN = 128

/**
 * Validate and normalize userId from request body or params.
 * Returns trimmed string (max 128 chars) or null if invalid.
 */
export function requireUserId(input: unknown): string | null {
  if (input == null) return null
  const s = typeof input === "string" ? input.trim().slice(0, USER_ID_MAX_LEN) : ""
  return s.length > 0 ? s : null
}

/**
 * Validate and normalize liveId from request body or params.
 * Returns trimmed string (max 128 chars) or null if invalid.
 */
export function requireLiveId(input: unknown): string | null {
  if (input == null) return null
  const s = typeof input === "string" ? input.trim().slice(0, LIVE_ID_MAX_LEN) : ""
  return s.length > 0 ? s : null
}
