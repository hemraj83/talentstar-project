/**
 * In-memory wallet OTP + short session (sensitive actions: payout, large ops).
 * Restart clears state — use Redis in production.
 */

const OTP_TTL_MS = 10 * 60 * 1000
const SESSION_TTL_MS = 30 * 60 * 1000

const pendingOtp = new Map<string, { code: string; expires: number }>()
const verifiedUntil = new Map<string, number>()

export function issueWalletOtp(userId: string): { code: string } {
  const code = String(Math.floor(100000 + Math.random() * 900000))
  pendingOtp.set(userId, { code, expires: Date.now() + OTP_TTL_MS })
  return { code }
}

export function verifyOtpAndOpenSession(userId: string, code: string): boolean {
  const p = pendingOtp.get(userId)
  if (!p || Date.now() > p.expires) return false
  if (p.code !== String(code).trim()) return false
  pendingOtp.delete(userId)
  verifiedUntil.set(userId, Date.now() + SESSION_TTL_MS)
  return true
}

/** One-shot: validate OTP without opening 30m session (e.g. inline payout with otp field). */
export function consumeOtpIfValid(userId: string, code: string): boolean {
  const p = pendingOtp.get(userId)
  if (!p || Date.now() > p.expires) return false
  if (p.code !== String(code).trim()) return false
  pendingOtp.delete(userId)
  verifiedUntil.set(userId, Date.now() + SESSION_TTL_MS)
  return true
}

export function isWalletSecurityActive(userId: string): boolean {
  const until = verifiedUntil.get(userId)
  return typeof until === "number" && until > Date.now()
}

export function getWalletSecurityExpiresAt(userId: string): number | null {
  const until = verifiedUntil.get(userId)
  if (typeof until !== "number" || until <= Date.now()) return null
  return until
}
