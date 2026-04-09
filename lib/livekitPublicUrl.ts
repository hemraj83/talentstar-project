/**
 * Browser LiveKit WebSocket URL. Only `NEXT_PUBLIC_*` vars are inlined into the client bundle;
 * `LIVEKIT_URL` (no prefix) is server-only and is never visible to `GoLiveButton` or other client code.
 */
export function getLiveKitClientWsUrl(): string | null {
  const raw = (process.env.NEXT_PUBLIC_LIVEKIT_URL ?? "").trim()
  if (!raw) return null
  if (process.env.NODE_ENV === "production" && raw.startsWith("ws://")) {
    return `wss://${raw.slice("ws://".length)}`
  }
  return raw
}
