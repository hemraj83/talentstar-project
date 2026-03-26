"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import type { LiveStream } from "@/lib/types"
import LiveRailCard from "@/components/home/LiveRailCard"
import StaggerGrid from "@/components/motion/StaggerGrid"
import { HomeSectionHeader, homeVideoGridClass } from "@/components/home/HomeSection"

const POLL_MS = 5000
const MAX_CARDS = 3

export default function LiveNowRow({ initialStreams }: { initialStreams: LiveStream[] }) {
  const [streams, setStreams] = useState(initialStreams)

  useEffect(() => {
    setStreams(initialStreams)
  }, [initialStreams])

  useEffect(() => {
    let cancelled = false
    const tick = async () => {
      try {
        const res = await fetch("/api/live/list", { cache: "no-store" })
        if (!res.ok || cancelled) return
        const data = (await res.json()) as {
          sessions?: Array<{ id: string; viewerCount?: number }>
        }
        const sessions = data.sessions ?? []
        if (sessions.length === 0) return
        setStreams((prev) =>
          prev.map((p) => {
            const s = sessions.find((x) => x.id === p.id)
            if (!s || typeof s.viewerCount !== "number") return p
            return { ...p, viewers: s.viewerCount }
          }),
        )
      } catch {
        /* ignore */
      }
    }
    const id = setInterval(() => void tick(), POLL_MS)
    void tick()
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const liveVideos = streams.filter((s) => s.isLive).slice(0, MAX_CARDS)

  return (
    <div className="space-y-4">
        <HomeSectionHeader
          emoji={
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
            </span>
          }
          title="Live Now"
          subtitle="Real-time streams — viewer counts refresh every few seconds."
          action={
            <Link
              href="/live"
              className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/90 transition hover:border-rose-500/40 hover:bg-rose-950/30 ts-focus-ring"
            >
              See All
            </Link>
          }
        />
        {liveVideos.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-white/55">
            No live sessions right now.{" "}
            <Link href="/live" className="font-semibold text-rose-300 hover:underline">
              Browse live hub
            </Link>
          </div>
        ) : (
          <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-live-refresh">
            {liveVideos.map((live) => (
              <LiveRailCard key={live.id} stream={live} />
            ))}
          </StaggerGrid>
        )}
    </div>
  )
}
