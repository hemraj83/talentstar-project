"use client"

import { useEffect, useState } from "react"
import type { SportsMatchState } from "@/lib/liveStore"
import SportsScoreboard from "@/components/live/SportsScoreboard"

export default function LivePlayer({
  title = "",
  creatorDisplayName = "",
  creatorHandle = "",
  viewerCount = 0,
  isLive = false,
  liveId = "",
  sportsMatch = null,
}: {
  title?: string
  creatorDisplayName?: string
  creatorHandle?: string
  viewerCount?: number
  isLive?: boolean
  liveId?: string
  sportsMatch?: SportsMatchState | null
}) {
  const [viewers, setViewers] = useState(() => Number(viewerCount) || 0)

  useEffect(() => {
    setViewers(Number(viewerCount) || 0)
  }, [viewerCount])

  /** Fallback when WebSocket unavailable */
  useEffect(() => {
    if (!liveId) return
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/live/${liveId}`)
        if (res.ok) {
          const data = (await res.json()) as { session?: { viewerCount?: number } }
          if (data?.session && typeof data.session.viewerCount === "number") {
            setViewers(data.session.viewerCount)
          }
        }
      } catch {
        // ignore
      }
    }, 12_000)
    return () => clearInterval(interval)
  }, [liveId])

  if (!liveId) {
    return (
      <div className="ts-card flex aspect-video flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/30 p-8">
        <div className="text-4xl">📺</div>
        <div className="mt-4 text-lg font-semibold text-white">Live ended</div>
        <div className="mt-2 text-sm text-white/60">Session not found</div>
      </div>
    )
  }

  if (!isLive) {
    return (
      <div className="ts-card flex aspect-video flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/30 p-8">
        <div className="text-4xl">📺</div>
        <div className="mt-4 text-lg font-semibold text-white">Live ended</div>
        <div className="mt-2 text-sm text-white/60">
          Thanks for watching
        </div>
      </div>
    )
  }

  return (
    <div className="ts-card overflow-hidden rounded-2xl border border-white/10">
      <div className="relative aspect-video bg-black/50">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-80"
          style={{ backgroundImage: "url(/thumbs/placeholder.svg)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
        {sportsMatch ? <SportsScoreboard match={sportsMatch} /> : null}
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <span className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
            LIVE
          </span>
          <span className="rounded-lg bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
            {(viewers ?? 0).toLocaleString()} watching
          </span>
        </div>
        <div className="absolute bottom-4 left-4 right-4">
          <div className="text-lg font-bold text-white">{title || "Live"}</div>
          <div className="mt-1 text-sm text-white/90">
            {creatorDisplayName || "Creator"} • @{creatorHandle || "creator"} • {(viewers ?? 0).toLocaleString()} viewers
          </div>
        </div>
      </div>
    </div>
  )
}
