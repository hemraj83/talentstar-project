const STORAGE_KEY = "ts_shorts_sound_on"

/** Whether the user chose Shorts audio on (persists like TikTok after first unmute). */
export function getShortsSoundOn(): boolean {
  if (typeof window === "undefined") return false
  return window.localStorage.getItem(STORAGE_KEY) === "1"
}

export function setShortsSoundOn(on: boolean): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem(STORAGE_KEY, on ? "1" : "0")
}
