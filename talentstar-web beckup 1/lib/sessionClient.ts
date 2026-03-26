"use client"

/** All authenticated API calls must use credentials: "include" for httpOnly cookies. */
export const CREDENTIALS_INCLUDE: RequestCredentials = "include"

export async function bootstrapAuthSession(userId: string): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      credentials: CREDENTIALS_INCLUDE,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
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
