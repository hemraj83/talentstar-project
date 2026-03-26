"use client"

import { useEffect, useState } from "react"
import type { SportsMatchState } from "@/lib/liveStore"

async function patchSports(
  liveId: string,
  userId: string,
  payload: Record<string, unknown>,
) {
  const res = await fetch(`/api/live/${encodeURIComponent(liveId)}/sports`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, ...payload }),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; session?: { sportsMatch?: SportsMatchState } }
  if (!res.ok) throw new Error(data.error ?? "Update failed")
  return data.session
}

export default function SportsMatchControls({
  liveId,
  userId,
  ready,
  match,
  onUpdated,
}: {
  liveId: string
  userId: string | null
  ready: boolean
  match: SportsMatchState
  onUpdated: (m: SportsMatchState) => void
}) {
  const [homeName, setHomeName] = useState(match.homeTeamName)
  const [awayName, setAwayName] = useState(match.awayTeamName)
  const [homeScore, setHomeScore] = useState(String(match.homeScore))
  const [awayScore, setAwayScore] = useState(String(match.awayScore))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    setHomeName(match.homeTeamName)
    setAwayName(match.awayTeamName)
    setHomeScore(String(match.homeScore))
    setAwayScore(String(match.awayScore))
  }, [match])

  if (!ready || !userId) {
    return (
      <p className="text-xs text-white/45">Loading broadcaster tools…</p>
    )
  }

  const broadcasterId = userId

  async function run(action: string, extra?: Record<string, unknown>) {
    setBusy(true)
    setErr(null)
    try {
      const session = await patchSports(liveId, broadcasterId, { action, ...extra })
      if (session?.sportsMatch) {
        onUpdated(session.sportsMatch)
        setHomeName(session.sportsMatch.homeTeamName)
        setAwayName(session.sportsMatch.awayTeamName)
        setHomeScore(String(session.sportsMatch.homeScore))
        setAwayScore(String(session.sportsMatch.awayScore))
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed")
    } finally {
      setBusy(false)
    }
  }

  async function applyNames(e: React.FormEvent) {
    e.preventDefault()
    await run("setTeams", { homeTeamName: homeName, awayTeamName: awayName })
  }

  const running = Boolean(match.timerRunningSinceIso)

  async function applyScores(e: React.FormEvent) {
    e.preventDefault()
    const h = Number.parseInt(homeScore, 10)
    const a = Number.parseInt(awayScore, 10)
    if (Number.isNaN(h) || Number.isNaN(a)) {
      setErr("Scores must be numbers")
      return
    }
    await run("setScores", { homeScore: h, awayScore: a })
  }

  return (
    <div className="space-y-4 rounded-2xl border border-emerald-500/25 bg-emerald-950/20 p-4">
      <div className="text-sm font-bold text-emerald-200">Scoreboard controls (broadcaster)</div>
      {err ? (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{err}</div>
      ) : null}

      <form onSubmit={applyNames} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs">
          <span className="text-white/55">Home team</span>
          <input
            value={homeName}
            onChange={(e) => setHomeName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="flex-1 text-xs">
          <span className="text-white/55">Away team</span>
          <input
            value={awayName}
            onChange={(e) => setAwayName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
        >
          Update names
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("incHome", { delta: 1 })}
          className="rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40"
        >
          Home +1
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("incAway", { delta: 1 })}
          className="rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40"
        >
          Away +1
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("incHome", { delta: -1 })}
          className="rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40"
        >
          Home −1
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("incAway", { delta: -1 })}
          className="rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40"
        >
          Away −1
        </button>
      </div>

      <form onSubmit={applyScores} className="flex flex-wrap items-end gap-2">
        <label className="text-xs">
          <span className="text-white/55">Home score</span>
          <input
            inputMode="numeric"
            value={homeScore}
            onChange={(e) => setHomeScore(e.target.value)}
            className="mt-1 w-20 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="text-xs">
          <span className="text-white/55">Away score</span>
          <input
            inputMode="numeric"
            value={awayScore}
            onChange={(e) => setAwayScore(e.target.value)}
            className="mt-1 w-20 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
        >
          Set scores
        </button>
      </form>

      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
        <button
          type="button"
          disabled={busy || running}
          onClick={() => void run("timerStart")}
          className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
        >
          Start clock
        </button>
        <button
          type="button"
          disabled={busy || !running}
          onClick={() => void run("timerPause")}
          className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40"
        >
          Pause
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("timerReset")}
          className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40"
        >
          Reset clock
        </button>
      </div>
    </div>
  )
}
