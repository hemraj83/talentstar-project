const STORAGE_KEY = "ts_saved_video_ids"

function parseIds(raw: string | null): Set<string> {
  if (!raw) return new Set()
  try {
    const data = JSON.parse(raw) as unknown
    if (!Array.isArray(data)) return new Set()
    return new Set(data.filter((x): x is string => typeof x === "string" && x.length > 0))
  } catch {
    return new Set()
  }
}

export function getSavedVideoIds(): Set<string> {
  if (typeof window === "undefined") return new Set()
  return parseIds(window.localStorage.getItem(STORAGE_KEY))
}

export function isVideoSaved(videoId: string): boolean {
  return getSavedVideoIds().has(videoId)
}

export function setVideoSaved(videoId: string, saved: boolean): void {
  if (typeof window === "undefined") return
  const next = getSavedVideoIds()
  if (saved) next.add(videoId)
  else next.delete(videoId)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
  window.dispatchEvent(new CustomEvent("ts_saved_videos_changed"))
}

export function toggleSavedVideo(videoId: string): boolean {
  const cur = isVideoSaved(videoId)
  setVideoSaved(videoId, !cur)
  return !cur
}
