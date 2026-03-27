/**
 * Lightweight anti-cheat: rate spikes + suspicion weighting.
 */

const RAPID_WINDOW_MS = 10_000
const RAPID_THRESHOLD = 8

type RapidState = { ts: number[] }

const rapidByUser = new Map<string, RapidState>()

export function recordRapidAction(userId: string): { ok: boolean; suspicionDelta: number } {
  const now = Date.now()
  const st = rapidByUser.get(userId) ?? { ts: [] }
  st.ts = st.ts.filter((t) => now - t < RAPID_WINDOW_MS)
  st.ts.push(now)
  rapidByUser.set(userId, st)

  if (st.ts.length >= RAPID_THRESHOLD) {
    return { ok: true, suspicionDelta: 0.15 }
  }
  return { ok: true, suspicionDelta: 0 }
}

export function mergeSuspicion(current: number, delta: number): number {
  return Math.min(1, Math.max(0, current + delta))
}
