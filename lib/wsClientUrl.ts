"use client"

/** Build WebSocket URL for battle sync; `token` is a short-lived JWT from POST /api/auth/ws-token. */
export function getBattleWebSocketUrl(token: string): string {
  const override = process.env.NEXT_PUBLIC_WS_URL
  if (override) {
    const sep = override.includes("?") ? "&" : "?"
    return `${override}${sep}token=${encodeURIComponent(token)}`
  }
  if (typeof window === "undefined") return ""
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:"
  const host = window.location.host
  return `${proto}//${host}/ws/battle?token=${encodeURIComponent(token)}`
}
