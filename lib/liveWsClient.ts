/** Browser-safe WebSocket path (matches `lib/liveWsServer` LIVE_WS_PATH). */
export const LIVE_WS_PATH = "/ws/live"

/** `token` is a short-lived JWT from POST /api/auth/ws-token (purpose: "live"). */
export function buildLiveWebSocketUrl(liveId: string, token: string): string {
  const proto = typeof window !== "undefined" && window.location.protocol === "https:" ? "wss:" : "ws:"
  const host = typeof window !== "undefined" ? window.location.host : "localhost:3000"
  const q = new URLSearchParams({ liveId, token })
  return `${proto}//${host}${LIVE_WS_PATH}?${q.toString()}`
}
