import "server-only"

import type { NextResponse } from "next/server"
import type { DecodedIdToken } from "firebase-admin/auth"
import { getFirebaseAdminAuth } from "@/lib/firebase/admin"
import {
  COOKIE_FIREBASE_SESSION,
  FIREBASE_SESSION_COOKIE_MAX_AGE_SEC,
  firebaseSessionCookieOptions,
} from "@/lib/auth/sessionConstants"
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

export function readFirebaseSessionCookieFromRequest(request: Request): string | null {
  const raw = request.headers.get("cookie") ?? ""
  return parseCookieHeader(raw).get(COOKIE_FIREBASE_SESSION) ?? null
}

function decodedIdTokenToUser(decoded: DecodedIdToken): {
  userId: string
  profile?: SessionUserClaims
} {
  const uid = decoded.uid
  const email = typeof decoded.email === "string" ? decoded.email : undefined
  const name =
    typeof decoded.name === "string"
      ? decoded.name
      : email?.split("@")[0] ?? undefined
  const picture = typeof decoded.picture === "string" ? decoded.picture : undefined
  const profile: SessionUserClaims = {
    provider: "firebase",
    email,
    name,
    picture,
  }
  return { userId: uid, profile }
}

export async function verifyFirebaseSessionCookie(
  sessionCookie: string,
): Promise<{ userId: string; profile?: SessionUserClaims } | null> {
  try {
    const auth = getFirebaseAdminAuth()
    const decoded = await auth.verifySessionCookie(sessionCookie, true)
    return decodedIdTokenToUser(decoded)
  } catch {
    return null
  }
}

export async function mintFirebaseSessionCookie(idToken: string): Promise<string> {
  const auth = getFirebaseAdminAuth()
  const expiresIn = FIREBASE_SESSION_COOKIE_MAX_AGE_SEC * 1000
  return auth.createSessionCookie(idToken, { expiresIn })
}

export function appendFirebaseSessionCookie(res: NextResponse, sessionCookie: string): void {
  const opts = firebaseSessionCookieOptions()
  res.cookies.set(COOKIE_FIREBASE_SESSION, sessionCookie, {
    ...opts,
    maxAge: FIREBASE_SESSION_COOKIE_MAX_AGE_SEC,
  })
}

export function clearFirebaseSessionCookie(res: NextResponse): void {
  const opts = firebaseSessionCookieOptions()
  res.cookies.set(COOKIE_FIREBASE_SESSION, "", { ...opts, maxAge: 0 })
}
