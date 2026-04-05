import * as jose from "jose"
import type { NextResponse } from "next/server"
import type { JWTPayload } from "jose"
import {
  ACCESS_TTL_SEC,
  COOKIE_ACCESS,
  COOKIE_FIREBASE_SESSION,
  COOKIE_REFRESH,
  REFRESH_TTL_SEC,
  cookieBaseOptions,
  firebaseSessionCookieOptions,
} from "@/lib/auth/sessionConstants"
import { getSessionSecretKey, JWT_ISSUER } from "@/lib/auth/sessionSecret"
import {
  ANONYMOUS_CLAIMS,
  type SessionUserClaims,
} from "@/lib/auth/sessionUserClaims"

export type SessionPayload = { sub: string; typ: "access" | "refresh" | "ws" }

const WS_TTL_SEC = 120

/** Compact private claim keys to keep cookies small. */
const K = { pvd: "pvd", eml: "eml", nam: "nam", pic: "pic" } as const

function claimsToPayload(claims: SessionUserClaims): Record<string, unknown> {
  const out: Record<string, unknown> = {
    [K.pvd]: claims.provider,
  }
  if (claims.email) out[K.eml] = claims.email.slice(0, 320)
  if (claims.name) out[K.nam] = claims.name.slice(0, 200)
  if (claims.picture) out[K.pic] = claims.picture.slice(0, 2048)
  return out
}

function payloadToClaims(payload: JWTPayload): SessionUserClaims {
  const pvd = payload[K.pvd] === "firebase" ? "firebase" : "anonymous"
  const eml = payload[K.eml]
  const nam = payload[K.nam]
  const pic = payload[K.pic]
  return {
    provider: pvd,
    email: typeof eml === "string" ? eml : undefined,
    name: typeof nam === "string" ? nam : undefined,
    picture: typeof pic === "string" ? pic : undefined,
  }
}

export type VerifiedAccessSession = { userId: string; claims: SessionUserClaims }

export async function signAccessToken(
  userId: string,
  claims: SessionUserClaims = ANONYMOUS_CLAIMS,
): Promise<string> {
  return new jose.SignJWT({
    typ: "access",
    ...claimsToPayload(claims),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(getSessionSecretKey())
}

export async function signRefreshToken(
  userId: string,
  claims: SessionUserClaims = ANONYMOUS_CLAIMS,
): Promise<string> {
  return new jose.SignJWT({
    typ: "refresh",
    ...claimsToPayload(claims),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_SEC}s`)
    .sign(getSessionSecretKey())
}

/** @returns userId only (backward compatible for gates). */
export async function verifyAccessToken(token: string): Promise<string | null> {
  const s = await verifyAccessTokenSession(token)
  return s?.userId ?? null
}

export async function verifyAccessTokenSession(
  token: string,
): Promise<VerifiedAccessSession | null> {
  try {
    const { payload } = await jose.jwtVerify(token, getSessionSecretKey(), {
      issuer: JWT_ISSUER,
    })
    if (payload.typ !== "access") return null
    const sub = typeof payload.sub === "string" ? payload.sub : null
    if (!sub) return null
    return { userId: sub, claims: payloadToClaims(payload) }
  } catch {
    return null
  }
}

export type VerifiedRefreshSession = { userId: string; claims: SessionUserClaims }

export async function verifyRefreshToken(token: string): Promise<string | null> {
  const s = await verifyRefreshTokenSession(token)
  return s?.userId ?? null
}

export async function verifyRefreshTokenSession(
  token: string,
): Promise<VerifiedRefreshSession | null> {
  try {
    const { payload } = await jose.jwtVerify(token, getSessionSecretKey(), {
      issuer: JWT_ISSUER,
    })
    if (payload.typ !== "refresh") return null
    const sub = typeof payload.sub === "string" ? payload.sub : null
    if (!sub) return null
    return { userId: sub, claims: payloadToClaims(payload) }
  } catch {
    return null
  }
}

export async function signWsToken(userId: string): Promise<string> {
  return new jose.SignJWT({ typ: "ws" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${WS_TTL_SEC}s`)
    .sign(getSessionSecretKey())
}

export async function verifyWsToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jose.jwtVerify(token, getSessionSecretKey(), {
      issuer: JWT_ISSUER,
    })
    if (payload.typ !== "ws") return null
    const sub = typeof payload.sub === "string" ? payload.sub : null
    return sub && sub.length > 0 ? sub : null
  } catch {
    return null
  }
}

export { WS_TTL_SEC }

export function appendSessionCookies(
  res: NextResponse,
  accessToken: string,
  refreshToken: string,
): void {
  const base = cookieBaseOptions()
  res.cookies.set(COOKIE_ACCESS, accessToken, {
    ...base,
    maxAge: ACCESS_TTL_SEC,
  })
  res.cookies.set(COOKIE_REFRESH, refreshToken, {
    ...base,
    maxAge: REFRESH_TTL_SEC,
  })
}

export function clearSessionCookies(res: NextResponse): void {
  const base = cookieBaseOptions()
  res.cookies.set(COOKIE_ACCESS, "", { ...base, maxAge: 0 })
  res.cookies.set(COOKIE_REFRESH, "", { ...base, maxAge: 0 })
  const fb = firebaseSessionCookieOptions()
  res.cookies.set(COOKIE_FIREBASE_SESSION, "", { ...fb, maxAge: 0 })
}

export function readTokensFromRequest(request: Request): {
  access: string | null
  refresh: string | null
} {
  const raw = request.headers.get("cookie") ?? ""
  const map = new Map<string, string>()
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=")
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    map.set(k, decodeURIComponent(v))
  }
  return {
    access: map.get(COOKIE_ACCESS) ?? null,
    refresh: map.get(COOKIE_REFRESH) ?? null,
  }
}
