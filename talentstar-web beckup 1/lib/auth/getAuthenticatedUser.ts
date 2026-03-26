import { verifyAccessToken, readTokensFromRequest } from "@/lib/auth/jwtTokens"

export type AuthenticatedUser = { userId: string }

/**
 * Returns the signed-in user from httpOnly **access** JWT only.
 * When expired, client must POST /api/auth/refresh (refresh cookie) then retry.
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  try {
    const { access } = readTokensFromRequest(request)
    if (!access) return null
    const userId = await verifyAccessToken(access)
    return userId ? { userId } : null
  } catch (error) {
    // Auth should never crash API handlers; callers decide whether auth is optional or required.
    console.error("[CRITICAL ERROR] getAuthenticatedUser failed", error)
    return null
  }
}

/**
 * Strict guard for API routes. Returns a Response to return, or the user.
 */
export async function requireAuthenticatedUser(
  request: Request,
): Promise<{ userId: string } | Response> {
  let user: { userId: string } | null = null

  try {
    user = await getAuthenticatedUser(request)
  } catch (error) {
    // Defensive: getAuthenticatedUser already catches, but keep this guard for migration safety.
    console.error("Auth error:", error)
  }

  if (!user?.userId) {
    try {
      const { jsonError } = await import("@/lib/errorHandler")
      return jsonError("Authentication required", 401, "AUTH_REQUIRED")
    } catch (error) {
      console.error("[CRITICAL ERROR] auth error response failed", error)
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  return user
}
