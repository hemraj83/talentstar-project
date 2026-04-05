export type SessionProvider = "firebase" | "anonymous"

/** Optional profile + provider stored in access/refresh JWTs (server-signed, httpOnly). */
export type SessionUserClaims = {
  provider: SessionProvider
  email?: string
  name?: string
  picture?: string
}

export const ANONYMOUS_CLAIMS: SessionUserClaims = { provider: "anonymous" }
