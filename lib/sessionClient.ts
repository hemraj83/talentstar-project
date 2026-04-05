"use client"

/** All authenticated API calls must use credentials: "include" for httpOnly cookies. */
export const CREDENTIALS_INCLUDE: RequestCredentials = "include"

/**
 * Ensures httpOnly session cookies exist. Identity is always server-issued (never pass client `userId`).
 * If a valid refresh cookie is present, the same subject is kept; otherwise a new anonymous user is minted.
 */
export async function bootstrapAuthSession(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      credentials: CREDENTIALS_INCLUDE,
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
    return res.ok
  } catch {
    return false
  }
}

export async function refreshAuthSession(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: CREDENTIALS_INCLUDE,
    })
    return res.ok
  } catch {
    return false
  }
}

export async function fetchWsTokenClient(purpose: "battle" | "live"): Promise<string | null> {
  try {
    const res = await fetch("/api/auth/ws-token", {
      method: "POST",
      credentials: CREDENTIALS_INCLUDE,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { success?: boolean; token?: string }
    return typeof data.token === "string" ? data.token : null
  } catch {
    return null
  }
}
