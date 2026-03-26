/** Browser-safe WebSocket path (matches `lib/liveWsServer` LIVE_WS_PATH). */
export const LIVE_WS_PATH = "/ws/live"

export function buildLiveWebSocketUrl(liveId: string, userId: string): string {
  const proto = typeof window !== "undefined" && window.location.protocol === "https:" ? "wss:" : "ws:"
  const host = typeof window !== "undefined" ? window.location.host : "localhost:3000"
  const q = new URLSearchParams({ liveId, userId })
  return `${proto}//${host}${LIVE_WS_PATH}?${q.toString()}`
}
