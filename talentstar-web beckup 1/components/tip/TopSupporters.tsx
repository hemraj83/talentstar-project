"use client"

import { useEffect, useState } from "react"
import { FaCrown } from "react-icons/fa"
import useAnonUserId from "@/lib/useAnonUserId"

type Row = { userId: string; amount: number }

export default function TopSupporters({
  creatorId,
  videoId,
  limit = 3,
}: {
  creatorId: string
  videoId: string
  limit?: number
}) {
  const viewerId = useAnonUserId()
  const [videoSupporters, setVideoSupporters] = useState<Row[]>([])
  const [weekly, setWeekly] = useState<{ weekKey: string; leaderboard: Row[] } | null>(null)

  useEffect(() => {
    if (!creatorId || !videoId) return
    fetch(
      `/api/tip/supporters?creatorId=${encodeURIComponent(creatorId)}&videoId=${encodeURIComponent(videoId)}&limit=${limit}`,
    )
      .then((r) => r.json())
      .then((d: { supporters?: Row[] }) => setVideoSupporters(d.supporters ?? []))
      .catch(() => {})
  }, [creatorId, videoId, limit])

  useEffect(() => {
    if (!creatorId) return
    fetch(`/api/tip/weekly-leaderboard?creatorId=${encodeURIComponent(creatorId)}&limit=10`)
      .then((r) => r.json())
      .then((d: { weekKey?: string; leaderboard?: Row[] }) => {
        if (d.weekKey && Array.isArray(d.leaderboard)) {
          setWeekly({ weekKey: d.weekKey, leaderboard: d.leaderboard })
        }
      })
      .catch(() => {})
  }, [creatorId])

  const hasWeekly = weekly && weekly.leaderboard.length > 0
  const hasVideo = videoSupporters.length > 0

  if (!hasWeekly && !hasVideo) return null

  return (
    <div className="space-y-3">
      {hasWeekly ? (
        <div className="rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-white/5 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/90">
              Weekly leaderboard
            </div>
            <div className="text-[10px] text-white/45">{weekly!.weekKey}</div>
          </div>
          <div className="mt-2 space-y-1.5">
            {weekly!.leaderboard.slice(0, 5).map((s, i) => {
              const isTop = i === 0
              const isYou = viewerId === s.userId
              return (
                <div
                  key={s.userId}
                  className={[
                    "flex items-center gap-2 rounded-lg px-2 py-1.5",
                    isTop ? "bg-amber-500/15 ring-1 ring-amber-400/30" : "bg-white/5",
                  ].join(" ")}
                >
                  <span className="flex w-6 items-center justify-center text-xs font-bold text-white/50">
                    {isTop ? (
                      <span className="text-amber-300" aria-label="Top supporter this week">
                        <FaCrown className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      `#${i + 1}`
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-white/90">
                    {s.userId.slice(0, 14)}
                    {s.userId.length > 14 ? "…" : ""}
                  </span>
                  {isYou ? (
                    <span className="rounded-md bg-[var(--ts-accent)]/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--ts-accent)]">
                      You
                    </span>
                  ) : null}
                  <span className="shrink-0 text-xs font-semibold text-[var(--ts-accent)]">
                    ⭐{s.amount.toLocaleString()}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {hasVideo ? (
        <div className="rounded-xl bg-white/5 px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
            Top on this video
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {videoSupporters.map((s, i) => (
              <div
                key={s.userId}
                className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2 py-1"
              >
                <span className="text-xs font-bold text-white/50">#{i + 1}</span>
                <span className="truncate text-xs font-medium text-white/90">
                  {s.userId.slice(0, 12)}…
                </span>
                <span className="text-xs text-[var(--ts-accent)]">⭐{s.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
