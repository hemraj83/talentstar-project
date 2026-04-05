import { sessionBootstrapSchema } from "@/lib/schemas/authSession"
import {
  signAccessToken,
  signRefreshToken,
  appendSessionCookies,
  clearSessionCookies,
  readTokensFromRequest,
  verifyRefreshTokenSession,
} from "@/lib/auth/jwtTokens"
import { ANONYMOUS_CLAIMS } from "@/lib/auth/sessionUserClaims"
import { isFirebaseAuthEnabled } from "@/lib/auth/firebaseEnabled"
import { jsonError, jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"
import { consumeAuthBootstrapRate } from "@/lib/rateLimit"
import { generateServerUserId } from "@/lib/auth/generateServerUserId"
import { zodErrorMessage } from "@/lib/zodErrorMessage"

/**
 * Establishes httpOnly session cookies. Identity is **always** server-issued:
 * - Valid refresh cookie → rotate tokens for the same subject + profile claims.
 * - Firebase enabled, no refresh → 401 (use POST /api/auth/firebase/session).
 * - Otherwise → mint anonymous `u_*` (local dev without Firebase).
 */
export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "local"
    const rl = consumeAuthBootstrapRate(ip)
    if (!rl.allowed) {
      return jsonError("Too many session attempts", 429, "RATE_LIMIT")
    }

    let raw: unknown = {}
    try {
      const text = await request.text()
      if (text.trim()) raw = JSON.parse(text) as unknown
    } catch {
      return jsonError("Invalid JSON", 400, "VALIDATION")
    }
    const bodyParsed = sessionBootstrapSchema.safeParse(raw)
    if (!bodyParsed.success) {
      return jsonError(zodErrorMessage(bodyParsed.error), 400, "VALIDATION")
    }
    void bodyParsed.data

    const { refresh } = readTokensFromRequest(request)
    if (refresh) {
      const session = await verifyRefreshTokenSession(refresh)
      if (session) {
        const [access, newRefresh] = await Promise.all([
          signAccessToken(session.userId, session.claims),
          signRefreshToken(session.userId, session.claims),
        ])
        const res = jsonSuccess({ userId: session.userId })
        appendSessionCookies(res, access, newRefresh)
        return res
      }
    }

    if (isFirebaseAuthEnabled()) {
      return jsonError("Sign in with Google or email to continue", 401, "LOGIN_REQUIRED")
    }

    const userId = generateServerUserId()
    const [access, newRefresh] = await Promise.all([
      signAccessToken(userId, ANONYMOUS_CLAIMS),
      signRefreshToken(userId, ANONYMOUS_CLAIMS),
    ])
    const res = jsonSuccess({ userId })
    appendSessionCookies(res, access, newRefresh)
    return res
  } catch (e) {
    if (e instanceof Error && e.message.includes("SESSION_SECRET")) {
      return jsonError("Server misconfiguration", 503, "CONFIG")
    }
    logApiError(e, { route: "/api/auth/session" })
    return jsonError("Session failed", 500)
  }
}

export async function DELETE() {
  const res = jsonSuccess({ ok: true })
  clearSessionCookies(res)
  return res
}
