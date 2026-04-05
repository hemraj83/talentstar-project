import {
  readFirebaseSessionCookieFromRequest,
  verifyFirebaseSessionCookie,
} from "@/lib/auth/firebaseSessionCookie"
import {
  readTokensFromRequest,
  verifyAccessTokenSession,
} from "@/lib/auth/jwtTokens"
import type { SessionUserClaims } from "@/lib/auth/sessionUserClaims"

export type AuthenticatedUser = { userId: string; profile?: SessionUserClaims }

/**
 * Resolves the signed-in user from (in order):
 * 1. httpOnly access JWT (`ts_access`)
 * 2. Firebase session cookie (`session`) from Admin `createSessionCookie` / `verifySessionCookie`
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  try {
    const { access } = readTokensFromRequest(request)
    if (access) {
      const session = await verifyAccessTokenSession(access)
      if (session) return { userId: session.userId, profile: session.claims }
    }
    const firebaseSession = readFirebaseSessionCookieFromRequest(request)
    if (firebaseSession) {
      const fb = await verifyFirebaseSessionCookie(firebaseSession)
      if (fb) return fb
    }
    return null
  } catch {
    // Auth should never crash API handlers; callers decide whether auth is optional or required.
    return null
  }
}

/**
 * Strict guard for API routes. Returns a Response to return, or the user.
 */
export async function requireAuthenticatedUser(
  request: Request,
): Promise<AuthenticatedUser | Response> {
  let user: AuthenticatedUser | null = null

  try {
    user = await getAuthenticatedUser(request)
  } catch {
    /* ignore */
  }

  if (!user?.userId) {
    try {
      const { jsonError } = await import("@/lib/errorHandler")
      return jsonError("Authentication required", 401, "AUTH_REQUIRED")
    } catch {
      return Response.json({ success: false, error: "Unauthorized", code: "AUTH_REQUIRED" }, { status: 401 })
    }
  }

  return user
}
