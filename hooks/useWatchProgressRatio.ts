"use client"

import { useEffect, useState } from "react"
import { getWatchProgressRatio } from "@/lib/watchProgressLocal"

export function useWatchProgressRatio(
  videoId: string,
  durationSeconds: number,
): number {
  const [ratio, setRatio] = useState(0)

  useEffect(() => {
    const sync = () => setRatio(getWatchProgressRatio(videoId, durationSeconds))

    sync()

    const onCustom = (ev: Event) => {
      const d = (ev as CustomEvent<{ videoId?: string }>).detail
      if (d?.videoId === videoId) sync()
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === "talentstar_video_progress") sync()
    }

    window.addEventListener("ts_watch_progress", onCustom)
    window.addEventListener("storage", onStorage)
    return () => {
      window.removeEventListener("ts_watch_progress", onCustom)
      window.removeEventListener("storage", onStorage)
    }
  }, [videoId, durationSeconds])

  return ratio
}
