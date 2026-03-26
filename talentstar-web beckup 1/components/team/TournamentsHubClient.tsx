"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useClientUserId } from "@/lib/useClientUserId"
import type { TeamTournament } from "@/lib/tournamentTypes"
import type { Team } from "@/lib/teamTypes"

export default function TournamentsHubClient() {
  const { userId, ready } = useClientUserId()
  const [tournaments, setTournaments] = useState<TeamTournament[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [tRes, teamRes] = await Promise.all([
        fetch("/api/tournaments", { cache: "no-store" }),
        fetch("/api/teams", { cache: "no-store" }),
      ])
      if (tRes.ok) {
        const d = (await tRes.json()) as { tournaments?: TeamTournament[] }
        setTournaments(d.tournaments ?? [])
      }
      if (teamRes.ok) {
        const d = (await teamRes.json()) as { teams?: Team[] }
        setTeams(d.teams ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function toggleTeam(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function createTournament(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || !userId) return
    setCreating(true)
    setErr(null)
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          name: name.trim() || "Team cup",
          description: description.trim(),
          teamIds: selected,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; tournament?: TeamTournament }
      if (!res.ok) {
        setErr(data.error ?? "Could not create")
        return
      }
      if (data.tournament?.id) {
        window.location.href = `/teams/competitions/${encodeURIComponent(data.tournament.id)}`
        return
      }
      await load()
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-white/5" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-10">
      <section className="rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.03] p-6">
        <h2 className="text-lg font-bold text-white">Create a single-elimination bracket</h2>
        <p className="mt-1 text-sm text-white/55">
          Pick TalentStar teams, generate rounds automatically, then record winners as matches finish. Performance
          stats update for every team.
        </p>
        {!ready ? (
          <p className="mt-4 text-sm text-white/45">Loading your session…</p>
        ) : (
          <form onSubmit={createTournament} className="mt-4 space-y-4">
            {err ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {err}
              </div>
            ) : null}
            <div>
              <label className="text-xs font-semibold text-white/70">Tournament name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full max-w-md rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-white"
                placeholder="e.g. Friday Night League"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white/70">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 min-h-[72px] w-full max-w-xl rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-white"
                placeholder="Rules, venue, prizes…"
              />
            </div>
            <div>
              <div className="text-xs font-semibold text-white/70">Teams (select at least 2)</div>
              <div className="mt-2 flex max-h-48 flex-wrap gap-2 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-3">
                {teams.length === 0 ? (
                  <span className="text-sm text-white/45">
                    No teams yet —{" "}
                    <Link href="/teams/new" className="text-cyan-400 hover:underline">
                      create one
                    </Link>
                  </span>
                ) : (
                  teams.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTeam(t.id)}
                      className={[
                        "rounded-full px-3 py-1.5 text-xs font-semibold transition",
                        selected.includes(t.id)
                          ? "bg-cyan-600 text-white"
                          : "bg-white/10 text-white/80 hover:bg-white/15",
                      ].join(" ")}
                    >
                      {t.name}
                    </button>
                  ))
                )}
              </div>
            </div>
            <button
              type="submit"
              disabled={creating || selected.length < 2}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg disabled:opacity-40"
            >
              {creating ? "Creating…" : "Create tournament"}
            </button>
          </form>
        )}
      </section>

      <section>
        <h2 className="text-lg font-bold text-white">Your tournaments</h2>
        {tournaments.length === 0 ? (
          <p className="mt-2 text-sm text-white/50">None yet — create one above.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {tournaments.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/teams/competitions/${encodeURIComponent(t.id)}`}
                  className="block rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-cyan-500/35 hover:bg-white/[0.06]"
                >
                  <div className="font-semibold text-white">{t.name}</div>
                  <div className="mt-1 line-clamp-2 text-xs text-white/50">{t.description || "—"}</div>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-white/45">
                    <span>{t.teamIds.length} teams</span>
                    <span>·</span>
                    <span>{t.status === "completed" ? "Completed" : "Open"}</span>
                    {t.championTeamId ? (
                      <>
                        <span>·</span>
                        <span className="text-amber-200/90">Champion locked in</span>
                      </>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
