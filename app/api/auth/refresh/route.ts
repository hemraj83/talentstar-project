import { readTokensFromRequest, verifyRefreshToken, signAccessToken, signRefreshToken, appendSessionCookies } from "@/lib/auth/jwtTokens"
import { jsonError, jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"

/** Mint new access (+ rotated refresh) from httpOnly refresh cookie. */
export async function POST(request: Request) {
  try {
    const { refresh } = readTokensFromRequest(request)
    if (!refresh) return jsonError("No refresh session", 401, "AUTH_REQUIRED")

    const userId = await verifyRefreshToken(refresh)
    if (!userId) return jsonError("Invalid or expired session", 401, "AUTH_INVALID")

    const [access, nextRefresh] = await Promise.all([
      signAccessToken(userId),
      signRefreshToken(userId),
    ])
    const res = jsonSuccess({ ok: true })
    appendSessionCookies(res, access, nextRefresh)
    return res
  } catch (e) {
    logApiError(e, { route: "/api/auth/refresh" })
    return jsonError("Refresh failed", 500)
  }
}
