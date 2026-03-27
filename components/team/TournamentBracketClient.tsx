"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useClientUserId } from "@/lib/useClientUserId"
import type { BracketMatch, BracketSide, TeamTournament } from "@/lib/tournamentTypes"
import { matchMap, resolveSide } from "@/lib/tournamentBracketUtils"

type TeamMeta = Record<string, { name: string; slug: string; avatarUrl: string }>

function sideLabel(
  side: BracketSide | null,
  all: Map<string, BracketMatch>,
  meta: TeamMeta,
): string {
  if (!side) return "—"
  if (side.type === "team") return meta[side.teamId]?.name ?? side.teamId
  const sub = all.get(side.matchId)
  if (!sub?.winnerTeamId) return "Winner pending"
  return meta[sub.winnerTeamId]?.name ?? sub.winnerTeamId
}

export default function TournamentBracketClient() {
  const params = useParams()
  const id = typeof params?.id === "string" ? params.id : ""
  const { userId, ready } = useClientUserId()
  const [tournament, setTournament] = useState<TeamTournament | null>(null)
  const [teamMeta, setTeamMeta] = useState<TeamMeta>({})
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setErr(null)
    try {
      const res = await fetch(`/api/tournaments/${encodeURIComponent(id)}`, { cache: "no-store" })
      if (!res.ok) {
        setErr("Not found")
        setTournament(null)
        return
      }
      const data = (await res.json()) as { tournament?: TeamTournament; teamMeta?: TeamMeta }
      setTournament(data.tournament ?? null)
      setTeamMeta(data.teamMeta ?? {})
    } catch {
      setErr("Failed to load")
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const all = useMemo(() => (tournament ? matchMap(tournament) : new Map<string, BracketMatch>()), [tournament])

  const rounds = useMemo(() => {
    if (!tournament) return []
    const map = new Map<number, BracketMatch[]>()
    for (const m of tournament.matches) {
      const arr = map.get(m.round) ?? []
      arr.push(m)
      map.set(m.round, arr)
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0])
  }, [tournament])

  const maxRound = useMemo(() => {
    if (!tournament?.matches.length) return 0
    return Math.max(...tournament.matches.map((m) => m.round))
  }, [tournament])

  async function pickWinner(match: BracketMatch, winnerTeamId: string) {
    if (!ready || !userId) return
    setBusy(match.id)
    setErr(null)
    try {
      const res = await fetch(`/api/tournaments/${encodeURIComponent(id)}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, matchId: match.id, winnerTeamId }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setErr(data.error ?? "Could not record winner")
        return
      }
      await load()
    } finally {
      setBusy(null)
    }
  }

  if (loading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-white/5" />
  }

  if (err && !tournament) {
    return (
      <div className="text-sm text-red-300">
        {err}{" "}
        <Link href="/teams/competitions" className="text-cyan-400 hover:underline">
          Back
        </Link>
      </div>
    )
  }

  if (!tournament) return null

  const isOrganizer = ready && userId && tournament.createdByUserId === userId

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/teams/competitions" className="text-sm text-cyan-400 hover:underline">
            ← Team competitions
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold text-white">{tournament.name}</h1>
          <p className="mt-1 max-w-[70ch] text-sm text-white/55">{tournament.description || "—"}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-white/60">
          {tournament.status === "completed" ? (
            <span className="font-semibold text-emerald-300">Completed</span>
          ) : (
            <span className="font-semibold text-amber-200">Open</span>
          )}
        </div>
      </div>

      {tournament.championTeamId ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/40 px-4 py-3 text-sm text-amber-100">
          Champion:{" "}
          <span className="font-bold text-white">
            {teamMeta[tournament.championTeamId]?.name ?? tournament.championTeamId}
          </span>
        </div>
      ) : null}

      {err ? <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{err}</div> : null}

      <div className="space-y-8">
        {rounds.map(([roundNum, matches]) => (
          <div key={roundNum}>
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-white/45">
              {roundNum === maxRound ? "Finals" : `Round ${roundNum + 1}`}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {matches.map((m) => {
                const a = resolveSide(m.teamA, all)
                const b = resolveSide(m.teamB, all)
                const canPick = Boolean(a && b && !m.winnerTeamId && isOrganizer)
                return (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-white/20"
                  >
                    <div className="text-[11px] font-mono text-white/35">Match {m.id.slice(-8)}</div>
                    <div className="mt-2 space-y-1 text-sm">
                      <div className="flex justify-between gap-2">
                        <span className="text-white/80">{sideLabel(m.teamA, all, teamMeta)}</span>
                        {m.winnerTeamId === a ? <span className="text-emerald-400">✓</span> : null}
                      </div>
                      <div className="text-center text-[10px] text-white/35">vs</div>
                      <div className="flex justify-between gap-2">
                        <span className="text-white/80">{sideLabel(m.teamB, all, teamMeta)}</span>
                        {m.winnerTeamId === b ? <span className="text-emerald-400">✓</span> : null}
                      </div>
                    </div>
                    {m.winnerTeamId ? (
                      <div className="mt-3 text-xs text-emerald-300/90">
                        Winner: {teamMeta[m.winnerTeamId]?.name ?? m.winnerTeamId}
                      </div>
                    ) : canPick ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy === m.id}
                          onClick={() => void pickWinner(m, a!)}
                          className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
                        >
                          {sideLabel(m.teamA, all, teamMeta)} wins
                        </button>
                        <button
                          type="button"
                          disabled={busy === m.id}
                          onClick={() => void pickWinner(m, b!)}
                          className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
                        >
                          {sideLabel(m.teamB, all, teamMeta)} wins
                        </button>
                      </div>
                    ) : !m.winnerTeamId ? (
                      <p className="mt-3 text-xs text-white/40">
                        {isOrganizer ? "Waiting for both sides to be known." : "Organizer records winners."}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <h3 className="text-sm font-bold text-white">Team performance (this hub)</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {tournament.teamIds.map((tid) => (
            <li key={tid} className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/team/${encodeURIComponent(teamMeta[tid]?.slug ?? tid)}`} className="text-cyan-300 hover:underline">
                {teamMeta[tid]?.name ?? tid}
              </Link>
              <span className="text-xs text-white/45">Track stats on each team profile</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
