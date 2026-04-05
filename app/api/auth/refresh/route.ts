import {
  readTokensFromRequest,
  verifyRefreshTokenSession,
  signAccessToken,
  signRefreshToken,
  appendSessionCookies,
} from "@/lib/auth/jwtTokens"
import { jsonError, jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"

/** Mint new access (+ rotated refresh) from httpOnly refresh cookie; preserves profile claims. */
export async function POST(request: Request) {
  try {
    const { refresh } = readTokensFromRequest(request)
    if (!refresh) return jsonError("No refresh session", 401, "AUTH_REQUIRED")

    const session = await verifyRefreshTokenSession(refresh)
    if (!session) return jsonError("Invalid or expired session", 401, "AUTH_INVALID")

    const [access, nextRefresh] = await Promise.all([
      signAccessToken(session.userId, session.claims),
      signRefreshToken(session.userId, session.claims),
    ])
    const res = jsonSuccess({ ok: true })
    appendSessionCookies(res, access, nextRefresh)
    return res
  } catch (e) {
    logApiError(e, { route: "/api/auth/refresh" })
    return jsonError("Refresh failed", 500)
  }
}
