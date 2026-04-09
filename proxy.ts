import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { verifyFirebaseSessionCookie } from "@/lib/auth/firebaseSessionCookie"
import {
  COOKIE_ACCESS,
  COOKIE_FIREBASE_SESSION,
} from "@/lib/auth/sessionConstants"
import { verifyAccessToken } from "@/lib/auth/jwtTokens"
import { adminSecretMatchesRequest, getAdminSecretFromEnv } from "@/lib/admin/adminSecret"

const REQUEST_ID_HEADER = "x-request-id"
type Bucket = { tokens: number; lastRefillMs: number }
const buckets = new Map<string, Bucket>()
const RATE_LIMIT_TOKENS = 10
const RATE_LIMIT_WINDOW_MS = 1000
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const PUBLIC_API_PREFIXES = [
  "/api/auth/",
  "/api/cron/",
  "/api/home-feed",
  "/api/trending-feed",
  "/api/for-you-feed",
  "/api/feed/",
  "/api/videos",
  "/api/video/",
  "/api/live/list",
  /** Subscribe-only LiveKit tokens may be minted without session (see POST /api/live/token + mode). */
  "/api/live/token",
]

function setSecurityHeaders(res: NextResponse): void {
  res.headers.set("X-Frame-Options", "DENY")
  res.headers.set("X-Content-Type-Options", "nosniff")
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  res.headers.set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
  res.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data: https:; media-src 'self' data: https: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' https: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  )
  res.headers.set("X-DNS-Prefetch-Control", "on")
  res.headers.set("X-XSS-Protection", "1; mode=block")
}

function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))
}

function isLoginPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/login/")
}

/** HTML document requests to these paths require a valid access JWT (see `verifyAccessToken`). */
function isProtectedAppPage(pathname: string): boolean {
  if (pathname.startsWith("/_next")) return false
  if (isLoginPath(pathname)) return false
  if (/\.(ico|png|jpg|jpeg|gif|webp|svg|txt|xml|webmanifest)$/i.test(pathname)) return false

  const prefixes = [
    "/dashboard",
    "/settings",
    "/wallet",
    "/upload",
    "/studio",
    "/creator",
    "/parent",
    "/brand/dashboard",
    "/analytics",
    "/status/upload",
    "/admin",
  ]
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true
  const allowed = (process.env.ALLOWED_ORIGINS ?? process.env.NEXT_PUBLIC_APP_URL ?? "").trim()
  if (!allowed) return true
  return allowed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(origin)
}

function getClientKey(req: NextRequest): string {
  const access = req.cookies.get("ts_access")?.value
  if (access) return `t:${access.slice(0, 24)}`
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "ip:unknown"
  return `ip:${ip}`
}

function isRateLimited(key: string): { limited: boolean; retryAfterSec?: number } {
  const now = Date.now()
  const current = buckets.get(key) ?? { tokens: RATE_LIMIT_TOKENS, lastRefillMs: now }
  const elapsed = now - current.lastRefillMs
  const refill = Math.floor((elapsed / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_TOKENS)
  const tokens = Math.min(RATE_LIMIT_TOKENS, current.tokens + Math.max(0, refill))
  const next: Bucket = {
    tokens: tokens > 0 ? tokens - 1 : 0,
    lastRefillMs: refill > 0 ? now : current.lastRefillMs,
  }
  buckets.set(key, next)
  if (tokens <= 0) return { limited: true, retryAfterSec: 1 }
  return { limited: false }
}

function reject(message: string, status: number, code?: string): NextResponse {
  const res = NextResponse.json(
    { success: false, error: message, ...(code ? { code } : {}) },
    { status },
  )
  setSecurityHeaders(res)
  return res
}

/** Mutating /api routes must carry a valid access JWT or Firebase session cookie except public prefixes, cron, and admin. */
async function gateMutatingApiJwt(req: NextRequest, pathname: string): Promise<NextResponse | null> {
  if (!pathname.startsWith("/api") || !MUTATING_METHODS.has(req.method)) return null
  if (isPublicApi(pathname)) return null
  if (pathname.startsWith("/api/cron/")) return null
  if (pathname.startsWith("/api/admin/")) return null

  const access = req.cookies.get(COOKIE_ACCESS)?.value ?? ""
  if (access && (await verifyAccessToken(access))) {
    return null
  }

  const sessionCookie = req.cookies.get(COOKIE_FIREBASE_SESSION)?.value ?? ""
  if (sessionCookie) {
    const fb = await verifyFirebaseSessionCookie(sessionCookie)
    if (fb?.userId) return null
  }

  return reject("Authentication required", 401, "AUTH_REQUIRED")
}

/**
 * Global proxy (Next.js 16+): request correlation, HTTPS redirect in production, security headers.
 * Replaces deprecated `middleware` convention; runs on Node.js runtime.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  const origin = req.headers.get("origin")

  if (!pathname.startsWith("/api")) {
    if (req.method === "GET" && isProtectedAppPage(pathname)) {
      const accept = req.headers.get("accept") ?? ""
      if (accept.includes("text/html")) {
        const access = req.cookies.get(COOKIE_ACCESS)?.value ?? ""
        const sub = access ? await verifyAccessToken(access) : null
        let ok = Boolean(sub)
        if (!ok) {
          const sessionCookie = req.cookies.get(COOKIE_FIREBASE_SESSION)?.value ?? ""
          const fb = sessionCookie ? await verifyFirebaseSessionCookie(sessionCookie) : null
          ok = Boolean(fb?.userId)
        }
        if (!ok) {
          const url = req.nextUrl.clone()
          url.pathname = "/login"
          url.searchParams.set("next", pathname + (req.nextUrl.search || ""))
          const res = NextResponse.redirect(url)
          setSecurityHeaders(res)
          return res
        }
      }
    }
  }

  if (pathname.startsWith("/api")) {
    if (req.method === "OPTIONS") {
      if (!isAllowedOrigin(origin)) return reject("Origin not allowed", 403)
      const preflight = NextResponse.json({}, { status: 204 })
      preflight.headers.set("Access-Control-Allow-Origin", origin ?? "null")
      preflight.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
      preflight.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token")
      preflight.headers.set("Access-Control-Allow-Credentials", "true")
      setSecurityHeaders(preflight)
      return preflight
    }

    if (MUTATING_METHODS.has(req.method) && !isAllowedOrigin(origin)) {
      return reject("CSRF protection blocked request", 403)
    }

    // Read-heavy public GETs (feed, videos, etc.) skip the global bucket so the shell + HomeFeed
    // can load in parallel without tripping 10 req/s in dev (React Strict Mode, HMR).
    const skipGlobalRateLimit = req.method === "GET" && isPublicApi(pathname)
    if (!skipGlobalRateLimit) {
      const rate = isRateLimited(getClientKey(req))
      if (rate.limited) {
        const limited = NextResponse.json(
          { success: false, error: "Rate limited", code: "RATE_LIMIT" },
          { status: 429 },
        )
        if (rate.retryAfterSec) limited.headers.set("Retry-After", String(rate.retryAfterSec))
        setSecurityHeaders(limited)
        return limited
      }
    }

    const jwtGate = await gateMutatingApiJwt(req, pathname)
    if (jwtGate) return jwtGate

    if (!isPublicApi(pathname)) {
      const hasAccessCookie = Boolean(req.cookies.get(COOKIE_ACCESS)?.value)
      const hasFirebaseSession = Boolean(req.cookies.get(COOKIE_FIREBASE_SESSION)?.value)
      const hasAuthHeader = Boolean(req.headers.get("authorization"))
      if (!hasAccessCookie && !hasFirebaseSession && !hasAuthHeader) {
        return reject("Authentication required", 401, "AUTH_REQUIRED")
      }
    }
  }

  const isAdminRoute = pathname.startsWith("/api/admin") || pathname.startsWith("/admin")
  if (isAdminRoute) {
    const adminSecret = getAdminSecretFromEnv()
    if (adminSecret) {
      if (!adminSecretMatchesRequest(req)) {
        return reject("Admin access denied", 403)
      }
    } else if (process.env.NODE_ENV === "production") {
      return reject("Admin secret not configured (ADMIN_SECRET)", 503)
    }
  }

  const response = NextResponse.next()
  const requestId = req.headers.get(REQUEST_ID_HEADER) ?? crypto.randomUUID()
  response.headers.set(REQUEST_ID_HEADER, requestId)

  if (process.env.NODE_ENV === "production") {
    const proto = req.headers.get("x-forwarded-proto")
    if (proto && proto !== "https") {
      const url = req.nextUrl.clone()
      url.protocol = "https:"
      return NextResponse.redirect(url, 308)
    }
  }

  if (pathname.startsWith("/api") && origin && isAllowedOrigin(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin)
    response.headers.set("Access-Control-Allow-Credentials", "true")
  }

  setSecurityHeaders(response)
  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
