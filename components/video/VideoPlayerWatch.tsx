"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import type { TalentCategory } from "@/lib/types"
import VideoPlayerWithTaste from "@/components/talent/VideoPlayerWithTaste"

const LS_KEY = "talentstar_autoplay_next"

export default function VideoPlayerWatch({
  src,
  poster,
  videoId,
  category,
  isLocked,
  unlockPrice,
  nextVideoId,
}: {
  src: string
  poster?: string
  videoId: string
  category: TalentCategory
  isLocked?: boolean
  unlockPrice?: number
  /** First suggestion for autoplay chain */
  nextVideoId: string | null
}) {
  const router = useRouter()
  const [autoplayNext, setAutoplayNext] = useState(true)
  const autoPlay = process.env.NEXT_PUBLIC_VIDEO_AUTOPLAY === "true"

  useEffect(() => {
    try {
      const v = localStorage.getItem(LS_KEY)
      if (v === "0") setAutoplayNext(false)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, autoplayNext ? "1" : "0")
    } catch {
      /* ignore */
    }
  }, [autoplayNext])

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return
    // eslint-disable-next-line no-console -- intentional watch-page debug
    console.log("VIDEO:", { videoId, src, poster })
  }, [videoId, src, poster])

  if (!src?.trim()) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-6 text-center text-sm text-white/90">
        This video has no valid <code className="text-white">videoUrl</code>. Check uploads or seed data.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <VideoPlayerWithTaste
        src={src}
        poster={poster}
        videoId={videoId}
        category={category}
        isLocked={isLocked}
        unlockPrice={unlockPrice}
        autoPlay={autoPlay}
        onVideoEnded={() => {
          if (autoplayNext && nextVideoId) router.push(`/video/${nextVideoId}`)
        }}
      />
      {nextVideoId ? (
        <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-[var(--ts-text-2)]">
          <input
            type="checkbox"
            checked={autoplayNext}
            onChange={(e) => setAutoplayNext(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-white/25 bg-white/5 accent-[var(--ts-accent)]"
          />
          Autoplay next video
        </label>
      ) : null}
    </div>
  )
}
