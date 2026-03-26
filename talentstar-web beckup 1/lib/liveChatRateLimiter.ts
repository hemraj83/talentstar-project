/**
 * Chat spam prevention: 1 message per 2 seconds per user.
 */

const lastMessageByUser = new Map<string, number>()
const WINDOW_MS = 2000

export function canSendMessage(userId: string): { allowed: boolean; retryAfterMs?: number } {
  const last = lastMessageByUser.get(userId)
  const now = Date.now()
  if (!last) return { allowed: true }
  const elapsed = now - last
  if (elapsed >= WINDOW_MS) return { allowed: true }
  return { allowed: false, retryAfterMs: WINDOW_MS - elapsed }
}

export function recordMessageSent(userId: string): void {
  lastMessageByUser.set(userId, Date.now())
}
