import * as jose from "jose"
import type { NextResponse } from "next/server"
import {
  ACCESS_TTL_SEC,
  COOKIE_ACCESS,
  COOKIE_REFRESH,
  REFRESH_TTL_SEC,
  cookieBaseOptions,
} from "@/lib/auth/sessionConstants"
import { getSessionSecretKey, JWT_ISSUER } from "@/lib/auth/sessionSecret"

export type SessionPayload = { sub: string; typ: "access" | "refresh" }

export async function signAccessToken(userId: string): Promise<string> {
  return new jose.SignJWT({ typ: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(getSessionSecretKey())
}

export async function signRefreshToken(userId: string): Promise<string> {
  return new jose.SignJWT({ typ: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_SEC}s`)
    .sign(getSessionSecretKey())
}

export async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jose.jwtVerify(token, getSessionSecretKey(), { issuer: JWT_ISSUER })
    if (payload.typ !== "access") return null
    const sub = typeof payload.sub === "string" ? payload.sub : null
    return sub && sub.length > 0 ? sub : null
  } catch {
    return null
  }
}

export async function verifyRefreshToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jose.jwtVerify(token, getSessionSecretKey(), { issuer: JWT_ISSUER })
    if (payload.typ !== "refresh") return null
    const sub = typeof payload.sub === "string" ? payload.sub : null
    return sub && sub.length > 0 ? sub : null
  } catch {
    return null
  }
}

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
