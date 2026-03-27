/**
 * Gift spam prevention: 1 gift per second per user.
 */

const lastGiftByUser = new Map<string, number>()
const WINDOW_MS = 1000

export function canSendGift(userId: string): { allowed: boolean; retryAfterMs?: number } {
  const last = lastGiftByUser.get(userId)
  const now = Date.now()
  if (!last) return { allowed: true }
  const elapsed = now - last
  if (elapsed >= WINDOW_MS) return { allowed: true }
  return { allowed: false, retryAfterMs: WINDOW_MS - elapsed }
}

export function recordGiftSent(userId: string): void {
  lastGiftByUser.set(userId, Date.now())
}
