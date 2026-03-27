/**
 * Client-side watch progress for thumbnail progress bars (YouTube-style).
 * Updated from the video player; read on feed cards.
 */

const KEY = "talentstar_video_progress"

export type WatchProgressEntry = { watchSec: number; durSec: number }

function readAll(): Record<string, WatchProgressEntry> {
  if (typeof window === "undefined") return {}
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    const p = JSON.parse(raw) as unknown
    if (!p || typeof p !== "object") return {}
    return p as Record<string, WatchProgressEntry>
  } catch {
    return {}
  }
}

export function saveWatchProgressLocal(
  videoId: string,
  watchSeconds: number,
  durationSeconds: number,
): void {
  if (typeof window === "undefined" || !videoId || durationSeconds <= 0) return
  const w = Math.max(0, Math.min(watchSeconds, durationSeconds))
  try {
    const all = readAll()
    all[videoId] = { watchSec: w, durSec: durationSeconds }
    localStorage.setItem(KEY, JSON.stringify(all))
    window.dispatchEvent(
      new CustomEvent("ts_watch_progress", { detail: { videoId } }),
    )
  } catch {
    /* quota / private mode */
  }
}

/** 0–1 ratio for UI progress bar. */
export function getWatchProgressRatio(
  videoId: string,
  fallbackDurationSeconds: number,
): number {
  const all = readAll()
  const e = all[videoId]
  if (!e || e.durSec <= 0) return 0
  const dur = fallbackDurationSeconds > 0 ? fallbackDurationSeconds : e.durSec
  return Math.min(1, Math.max(0, e.watchSec / dur))
}
