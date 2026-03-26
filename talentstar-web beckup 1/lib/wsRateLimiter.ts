/**
 * In-memory rate limits for WebSocket message flood (not coin actions).
 */

const WINDOW_MS = 60_000
const MAX_MESSAGES = 80

const windows = new Map<string, number[]>()

export function allowWsMessage(userId: string): boolean {
  const now = Date.now()
  const list = (windows.get(userId) ?? []).filter((t) => now - t < WINDOW_MS)
  if (list.length >= MAX_MESSAGES) return false
  list.push(now)
  windows.set(userId, list)
  return true
}
