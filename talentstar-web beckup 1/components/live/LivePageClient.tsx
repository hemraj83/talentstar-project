"use client"

import { useCallback, useEffect, useState } from "react"
import LiveStreamCard from "@/components/talent/LiveStreamCard"
import type { LiveStream } from "@/lib/types"
import { useClientUserId } from "@/lib/useClientUserId"

type ApiSession = {
  id: string
  creatorId: string
  title: string
  category: string
  viewerCount: number
  isLive: boolean
  startedAt: string
  creatorHandle?: string
  creatorDisplayName?: string
  creatorAvatar?: string
  sportsMatch?: unknown
}

function toLiveStream(s: ApiSession): LiveStream {
  return {
    id: s.id,
    title: s.title,
    category: s.category as LiveStream["category"],
    creatorId: s.creatorId,
    thumbnailUrl: s.creatorAvatar ?? "/thumbs/placeholder.svg",
    isLive: s.isLive,
    viewers: s.viewerCount,
    startedAtISO: s.startedAt,
    isSportsBroadcast: Boolean(s.sportsMatch),
  }
}

export default function LivePageClient() {
  const { userId, ready } = useClientUserId()
  const [sessions, setSessions] = useState<LiveStream[]>([])
  const [loading, setLoading] = useState(true)
  const [startingDemo, setStartingDemo] = useState(false)
  const [startingSports, setStartingSports] = useState(false)

  const fetchSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/live/list")
      if (res.ok) {
        const data = (await res.json()) as { sessions?: ApiSession[] }
        setSessions((data.sessions ?? []).map(toLiveStream))
      }
    } catch {
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchSessions().then(() => {
      if (cancelled) return
    })
    const interval = setInterval(fetchSessions, 8000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [fetchSessions])

  const startDemoLive = async () => {
    if (!ready || !userId) return
    setStartingDemo(true)
    try {
      const res = await fetch("/api/live/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorId: "c1",
          title: "Live Talent Show: Vocals + Requests",
          category: "singing",
          broadcasterUserId: userId,
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { session?: { id: string } }
        if (data.session?.id) {
          window.location.href = `/live/${data.session.id}`
          return
        }
      }
      await fetchSessions()
    } finally {
      setStartingDemo(false)
    }
  }

  const startSportsLive = async () => {
    if (!ready || !userId) return
    setStartingSports(true)
    try {
      const res = await fetch("/api/live/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorId: "c1",
          title: "Local sports — Team vs Team",
          category: "live",
          broadcasterUserId: userId,
          sports: {
            homeTeamName: "Home",
            awayTeamName: "Away",
          },
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { session?: { id: string } }
        if (data.session?.id) {
          window.location.href = `/live/${data.session.id}`
          return
        }
      }
      await fetchSessions()
    } finally {
      setStartingSports(false)
    }
  }

  const startDisabled = !ready || !userId

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-white/45">Go live</span>
        <button
          type="button"
          onClick={() => void startDemoLive()}
          disabled={startingDemo || startDisabled}
          title={startDisabled ? "Loading your session id…" : undefined}
          className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
        >
          {startingDemo ? "Starting…" : "Talent show (demo)"}
        </button>
        <button
          type="button"
          onClick={() => void startSportsLive()}
          disabled={startingSports || startDisabled}
          title={startDisabled ? "Loading your session id…" : undefined}
          className="rounded-xl border border-emerald-500/40 bg-emerald-600/90 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40 ts-focus-ring"
        >
          {startingSports ? "Starting…" : "Local sports (scoreboard)"}
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="aspect-video animate-pulse rounded-2xl bg-white/5"
            />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="ts-card flex flex-col items-center justify-center rounded-2xl border border-white/10 p-12">
          <div className="text-5xl">📺</div>
          <div className="mt-4 text-lg font-semibold text-white">
            No live streams right now
          </div>
          <p className="mt-2 max-w-md text-center text-sm text-white/60">
            Start a demo stream or a local sports match with team names, a live scoreboard, manual scoring, and a match
            clock.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {sessions.map((s) => (
            <LiveStreamCard key={s.id} stream={s} />
          ))}
        </div>
      )}
    </div>
  )
}
