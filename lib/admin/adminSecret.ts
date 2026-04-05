import type { NextRequest } from "next/server"

/**
 * Single admin credential for TalentStar: `ADMIN_SECRET` in env.
 * Accept either:
 * - `Authorization: Bearer <ADMIN_SECRET>` (preferred)
 * - `X-Admin-Token: <ADMIN_SECRET>` (legacy / tooling)
 *
 * `ADMIN_TOKEN` is supported as a fallback env alias only when `ADMIN_SECRET` is unset.
 */
export function getAdminSecretFromEnv(): string | null {
  const a = process.env.ADMIN_SECRET?.trim()
  if (a) return a
  const b = process.env.ADMIN_TOKEN?.trim()
  return b || null
}

/** Extract client-provided admin token from request (Bearer or X-Admin-Token). */
export function getProvidedAdminToken(request: Request | NextRequest): string | null {
  const auth = request.headers.get("authorization")
  if (auth) {
    const m = auth.match(/^Bearer\s+(.+)$/i)
    const t = m?.[1]?.trim()
    if (t) return t
  }
  const x = request.headers.get("x-admin-token")?.trim()
  return x || null
}

export function adminSecretMatchesRequest(request: Request | NextRequest): boolean {
  const secret = getAdminSecretFromEnv()
  if (!secret) return false
  const provided = getProvidedAdminToken(request)
  return Boolean(provided && provided === secret)
}
