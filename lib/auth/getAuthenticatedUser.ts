import { cookies } from "next/headers"
import {
  verifyFirebaseSessionCookie,
} from "@/lib/auth/firebaseSessionCookie"
import {
  COOKIE_ACCESS,
  COOKIE_FIREBASE_SESSION,
} from "@/lib/auth/sessionConstants"
import { verifyAccessTokenSession } from "@/lib/auth/jwtTokens"
import type { SessionUserClaims } from "@/lib/auth/sessionUserClaims"

function parseCookieHeader(cookieHeader: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=")
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    map.set(k, decodeURIComponent(v))
  }
  return map
}

/** Merges `Cookie` header with `cookies()` so App Route handlers see the same values as the client sent. */
async function readAuthCookies(request: Request): Promise<Map<string, string>> {
  const map = parseCookieHeader(request.headers.get("cookie") ?? "")
  try {
    const store = await cookies()
    for (const c of store.getAll()) {
      if (!map.has(c.name)) map.set(c.name, c.value)
    }
  } catch {
    /* `cookies()` outside a request (e.g. static) — header only */
  }
  return map
}

export type AuthenticatedUser = { userId: string; profile?: SessionUserClaims }

/**
 * Resolves the signed-in user from (in order):
 * 1. httpOnly access JWT (`ts_access`)
 * 2. Firebase session cookie (`session`) from Admin `createSessionCookie` / `verifySessionCookie`
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  try {
    const map = await readAuthCookies(request)
    const access = map.get(COOKIE_ACCESS) ?? null
    if (access) {
      const session = await verifyAccessTokenSession(access)
      if (session) return { userId: session.userId, profile: session.claims }
    }
    const firebaseSession = map.get(COOKIE_FIREBASE_SESSION) ?? null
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
