export const COOKIE_ACCESS = "ts_access"
export const COOKIE_REFRESH = "ts_refresh"

export const ACCESS_TTL_SEC = 60 * 15 // 15 minutes
export const REFRESH_TTL_SEC = 60 * 60 * 24 * 7 // 7 days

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
