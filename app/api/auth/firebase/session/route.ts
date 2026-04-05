import { jsonError, jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"
import { consumeAuthBootstrapRate } from "@/lib/rateLimit"
import { firebaseIdTokenBodySchema } from "@/lib/schemas/firebaseAuth"
import { zodErrorMessage } from "@/lib/zodErrorMessage"
import type { DecodedIdToken } from "firebase-admin/auth"
import { getFirebaseAdminAuth } from "@/lib/firebase/admin"
import { isFirebaseAuthEnabled } from "@/lib/auth/firebaseEnabled"
import { clearSessionCookies } from "@/lib/auth/jwtTokens"
import {
  appendFirebaseSessionCookie,
  mintFirebaseSessionCookie,
} from "@/lib/auth/firebaseSessionCookie"

/**
 * Exchange a Firebase ID token for an httpOnly Firebase **session** cookie (`session`).
 * Verified on each request via Admin `verifySessionCookie` (see `getAuthenticatedUser`).
 */
export async function POST(request: Request) {
  try {
    if (!isFirebaseAuthEnabled()) {
      return jsonError("Firebase Auth is not configured on the server", 503, "CONFIG")
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "local"
    const rl = consumeAuthBootstrapRate(ip)
    if (!rl.allowed) {
      return jsonError("Too many sign-in attempts", 429, "RATE_LIMIT")
    }

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return jsonError("Invalid JSON", 400, "VALIDATION")
    }
    const parsed = firebaseIdTokenBodySchema.safeParse(raw)
    if (!parsed.success) {
      return jsonError(zodErrorMessage(parsed.error), 400, "VALIDATION")
    }

    const { idToken } = parsed.data
    let decoded: DecodedIdToken
    try {
      decoded = await getFirebaseAdminAuth().verifyIdToken(idToken, true)
    } catch {
      return jsonError("Invalid or expired Firebase credential", 401, "AUTH_INVALID")
    }

    const uid = decoded.uid

    let sessionCookie: string
    try {
      sessionCookie = await mintFirebaseSessionCookie(idToken)
    } catch (e) {
      logApiError(e, { route: "POST /api/auth/firebase/session", step: "createSessionCookie" })
      return jsonError("Could not create session cookie", 500, "SESSION_COOKIE")
    }

    const res = jsonSuccess({
      userId: uid,
      provider: "firebase" as const,
    })
    clearSessionCookies(res)
    appendFirebaseSessionCookie(res, sessionCookie)
    return res
  } catch (e) {
    logApiError(e, { route: "POST /api/auth/firebase/session" })
    return jsonError("Sign-in failed", 500)
  }
}
