"use client"

/** Build WebSocket URL for battle sync (same host as the page). */
export function getBattleWebSocketUrl(userId: string): string {
  const override = process.env.NEXT_PUBLIC_WS_URL
  if (override) {
    const sep = override.includes("?") ? "&" : "?"
    return `${override}${sep}userId=${encodeURIComponent(userId)}`
  }
  if (typeof window === "undefined") return ""
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:"
  const host = window.location.host
  return `${proto}//${host}/ws/battle?userId=${encodeURIComponent(userId)}`
}
