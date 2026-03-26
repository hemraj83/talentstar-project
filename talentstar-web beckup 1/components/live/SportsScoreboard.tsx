"use client"

import { useEffect, useMemo, useState } from "react"
import type { SportsMatchState } from "@/lib/liveStore"
import { formatCount } from "@/lib/format"

function formatMatchClock(totalMs: number) {
  const s = Math.floor(Math.max(0, totalMs) / 1000)
  const m = Math.floor(s / 60)
  const sec = s % 60
  if (m >= 60) {
    const h = Math.floor(m / 60)
    const mm = m % 60
    return `${h}:${String(mm).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
  }
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
}

function displayElapsedMs(match: SportsMatchState) {
  let total = Math.max(0, match.timerElapsedMs)
  if (match.timerRunningSinceIso) {
    total += Math.max(0, Date.now() - new Date(match.timerRunningSinceIso).getTime())
  }
  return total
}

export default function SportsScoreboard({ match }: { match: SportsMatchState }) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!match.timerRunningSinceIso) return
    const id = window.setInterval(() => setTick((x) => x + 1), 1000)
    return () => window.clearInterval(id)
  }, [match.timerRunningSinceIso, match.timerElapsedMs])

  const elapsed = useMemo(
    () => displayElapsedMs(match),
    [match.timerElapsedMs, match.timerRunningSinceIso, tick],
  )

  const running = Boolean(match.timerRunningSinceIso)

  const homeCoins = match.homeSupportCoins ?? 0
  const awayCoins = match.awaySupportCoins ?? 0
  const totalCoins = homeCoins + awayCoins
  const homePct = totalCoins > 0 ? (homeCoins / totalCoins) * 100 : 50

  return (
    <div className="pointer-events-none absolute right-3 top-14 max-w-[min(100%-1.5rem,420px)] sm:right-4 sm:top-16">
      <div className="rounded-2xl border border-white/20 bg-black/75 px-3 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-4 sm:py-3">
        <div className="text-center text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/90">
          Local sports
        </div>
        <div className="mt-2 flex items-stretch justify-between gap-2 sm:gap-4">
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-[11px] font-semibold text-white sm:text-xs">{match.homeTeamName}</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-white sm:text-3xl">{match.homeScore}</div>
          </div>
          <div className="flex flex-col items-center justify-center px-1">
            <span className="text-lg font-black text-white/40 sm:text-xl">—</span>
          </div>
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-[11px] font-semibold text-white sm:text-xs">{match.awayTeamName}</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-white sm:text-3xl">{match.awayScore}</div>
            <div className="mt-1 text-[10px] font-semibold text-amber-200/90">⭐{formatCount(awayCoins)}</div>
          </div>
        </div>
        <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
          <div className="text-center text-[9px] font-bold uppercase tracking-wider text-amber-200/85">
            Support meter
          </div>
          <div className="flex h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="bg-cyan-500 transition-[width] duration-500"
              style={{ width: `${homePct}%` }}
            />
            <div
              className="bg-violet-500 transition-[width] duration-500"
              style={{ width: `${100 - homePct}%` }}
            />
          </div>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 border-t border-white/10 pt-2">
          <span
            className={[
              "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
              running ? "bg-red-600/90 text-white" : "bg-white/10 text-white/70",
            ].join(" ")}
          >
            {running ? "Live clock" : "Stopped"}
          </span>
          <span className="font-mono text-lg font-bold tabular-nums text-amber-200 sm:text-xl">
            {formatMatchClock(elapsed)}
          </span>
        </div>
      </div>
    </div>
  )
}
