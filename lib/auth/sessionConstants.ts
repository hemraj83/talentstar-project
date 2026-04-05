export const COOKIE_ACCESS = "ts_access"
export const COOKIE_REFRESH = "ts_refresh"

/** Firebase Admin session cookie (httpOnly); verified via `verifySessionCookie`. */
export const COOKIE_FIREBASE_SESSION = "session"

export const ACCESS_TTL_SEC = 60 * 15 // 15 minutes
export const REFRESH_TTL_SEC = 60 * 60 * 24 * 7 // 7 days

/** Firebase session cookie lifetime (seconds). Admin allows 5 min–14 days; we use 5 days. */
export const FIREBASE_SESSION_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 5

export function cookieBaseOptions(): {
  httpOnly: true
  path: string
  sameSite: "lax"
  secure: boolean
} {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  }
}

/** Same as app JWT cookies: `secure` off on localhost / dev so cookies work over HTTP. */
export function firebaseSessionCookieOptions(): {
  httpOnly: true
  path: string
  sameSite: "lax"
  secure: boolean
} {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  }
}
