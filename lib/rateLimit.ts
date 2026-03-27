/**
 * In-memory sliding-window rate limits (per process).
 * Replace with Redis for multi-instance production.
 */

type Bucket = { windowStart: number; count: number }

const WINDOW_MS = 1000
const DEFAULT_MAX = 10

const globalBuckets = new Map<string, Bucket>()

function prune(key: string, now: number, windowMs: number): Bucket {
  const b = globalBuckets.get(key)
  if (!b || now - b.windowStart >= windowMs) {
    const next = { windowStart: now, count: 0 }
    globalBuckets.set(key, next)
    return next
  }
  return b
}

export function consumeRateLimit(
  key: string,
  maxPerWindow = DEFAULT_MAX,
  windowMs = WINDOW_MS,
): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now()
  const b = prune(key, now, windowMs)
  if (now - b.windowStart >= windowMs) {
    b.windowStart = now
    b.count = 0
  }
  b.count += 1
  globalBuckets.set(key, b)
  if (b.count <= maxPerWindow) return { allowed: true }
  return { allowed: false, retryAfterMs: b.windowStart + windowMs - now }
}

const walletBuckets = new Map<string, Bucket>()
const WALLET_WINDOW_MS = 60_000
const WALLET_MAX = 30

export function consumeWalletRate(userId: string): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now()
  const key = `w:${userId}`
  let b = walletBuckets.get(key)
  if (!b || now - b.windowStart >= WALLET_WINDOW_MS) {
    b = { windowStart: now, count: 0 }
  }
  if (now - b.windowStart >= WALLET_WINDOW_MS) {
    b.windowStart = now
    b.count = 0
  }
  b.count += 1
  walletBuckets.set(key, b)
  if (b.count <= WALLET_MAX) return { allowed: true }
  return { allowed: false, retryAfterMs: b.windowStart + WALLET_WINDOW_MS - now }
}

const authBootBuckets = new Map<string, Bucket>()
const AUTH_BOOT_WINDOW = 60_000
const AUTH_BOOT_MAX = 20

export function consumeAuthBootstrapRate(ip: string): { allowed: boolean } {
  const now = Date.now()
  const key = `ab:${ip}`
  let b = authBootBuckets.get(key)
  if (!b || now - b.windowStart >= AUTH_BOOT_WINDOW) {
    b = { windowStart: now, count: 0 }
  }
  b.count += 1
  authBootBuckets.set(key, b)
  return { allowed: b.count <= AUTH_BOOT_MAX }
}
