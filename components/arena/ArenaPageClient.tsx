"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useClientUserId } from "@/lib/useClientUserId"
import type { ArenaBattle, BattleLbRow } from "@/lib/battleTypes"
import {
  BOOST_COINS,
  PRO_ENTRY_COINS,
  TOURNAMENT_ENTRY_COINS,
  VIP_ENTRY_COINS,
  VOTE_PACK_COINS,
} from "@/lib/battleConstants"
import type { TalentCategory } from "@/lib/types"

const CATEGORIES: TalentCategory[] = ["singing", "dance", "magic", "comedy"]

export default function ArenaPageClient() {
  const { userId, ready } = useClientUserId()
  const [battles, setBattles] = useState<ArenaBattle[]>([])
  const [leaderboard, setLeaderboard] = useState<BattleLbRow[]>([])
  const [loading, setLoading] = useState(true)
  const [matching, setMatching] = useState(false)
  const [category, setCategory] = useState<TalentCategory>("singing")
  const [msg, setMsg] = useState<string | null>(null)
  const [opponentUserId, setOpponentUserId] = useState("")
  const [creatorId, setCreatorId] = useState("c1")
  const [opponentCreatorId, setOpponentCreatorId] = useState("c2")
  const [isPublic, setIsPublic] = useState(true)
  const [rulesText, setRulesText] = useState("")
  const [proBusy, setProBusy] = useState(false)
  const [tourneyBusy, setTourneyBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch("/api/battles", { cache: "no-store" })
    if (res.ok) {
      const data = (await res.json()) as { battles?: ArenaBattle[]; leaderboard?: BattleLbRow[] }
      setBattles(data.battles ?? [])
      setLeaderboard(data.leaderboard ?? [])
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await load()
      if (!cancelled) setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [load])

  async function quickMatch() {
    if (!ready || !userId) return
    setMatching(true)
    setMsg(null)
    try {
      const res = await fetch("/api/battles/quick-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, category }),
      })
      const data = (await res.json()) as { matched?: boolean; battle?: ArenaBattle; error?: string }
      if (!res.ok) {
        setMsg(data.error ?? "Matchmaking failed")
        return
      }
      if (data.matched && data.battle?.battleId) {
        window.location.href = `/battle/${encodeURIComponent(data.battle.battleId)}`
        return
      }
      setMsg("Queued — stay on this page; we’ll pair you when another player joins the same category.")
    } finally {
      setMatching(false)
    }
  }

  async function createPro() {
    if (!ready || !userId) return
    const opp = opponentUserId.trim()
    if (!opp) {
      setMsg("Enter opponent user id (from another device/browser session)")
      return
    }
    setProBusy(true)
    setMsg(null)
    try {
      const res = await fetch("/api/battles/pro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          opponentUserId: opp,
          creatorId,
          opponentCreatorId,
          category,
          isPublic,
          rulesText: rulesText.trim() || undefined,
        }),
      })
      const data = (await res.json()) as { battle?: ArenaBattle; error?: string }
      if (!res.ok) {
        setMsg(data.error ?? "Could not create Pro battle")
        return
      }
      if (data.battle?.battleId) {
        window.location.href = `/battle/${encodeURIComponent(data.battle.battleId)}`
      }
    } finally {
      setProBusy(false)
    }
  }

  async function createTournament() {
    if (!ready || !userId) return
    const opp = opponentUserId.trim()
    if (!opp) {
      setMsg("Enter opponent user id")
      return
    }
    setTourneyBusy(true)
    setMsg(null)
    try {
      const res = await fetch("/api/battles/tournament-duel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          opponentUserId: opp,
          creatorId,
          opponentCreatorId,
          category,
        }),
      })
      const data = (await res.json()) as { battle?: ArenaBattle; error?: string }
      if (!res.ok) {
        setMsg(data.error ?? "Could not create tournament duel")
        return
      }
      if (data.battle?.battleId) {
        window.location.href = `/battle/${encodeURIComponent(data.battle.battleId)}`
      }
    } finally {
      setTourneyBusy(false)
    }
  }

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
  }

  return (
    <div className="space-y-10">
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-5 lg:col-span-2">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-300/90">1 · Quick</div>
          <h3 className="mt-1 text-lg font-bold text-white">Viral mode</h3>
          <p className="mt-2 text-sm text-white/55">
            Free entry · 60–180s · Random match · Light rewards. Built for acquisition + retention.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TalentCategory)}
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!ready || matching}
              onClick={() => void quickMatch()}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              {matching ? "Matching…" : "Find match"}
            </button>
          </div>
          {msg ? <p className="mt-3 text-xs text-amber-200/90">{msg}</p> : null}
          {ready && userId ? (
            <p className="mt-2 text-[10px] font-mono text-white/35">
              Your user id: {userId}{" "}
              <button
                type="button"
                className="text-cyan-400/90 underline"
                onClick={() => void navigator.clipboard.writeText(userId)}
              >
                Copy
              </button>
            </p>
          ) : null}
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-white/55">
          <p>
            <span className="font-semibold text-white">Pro</span> &amp;{" "}
            <span className="font-semibold text-white">Tournament</span> require linked creator IDs + trust
            threshold (≥45). Entry: {PRO_ENTRY_COINS} / {TOURNAMENT_ENTRY_COINS} ⭐.
          </p>
          <p className="mt-3 text-xs">
            Prize splits: Pro winner 70% / platform 30%. Tournament 60% / 30% / 10% (2-player duel).
          </p>
          <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
            <p className="text-[11px] text-white/40">
              Your session id is used as <span className="font-mono text-white/60">userId</span>. Paste your
              opponent&apos;s id from their Arena page (dev tools / storage).
            </p>
            <input
              value={opponentUserId}
              onChange={(e) => setOpponentUserId(e.target.value)}
              placeholder="Opponent user id"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs font-mono text-white"
            />
            <div className="flex flex-wrap gap-2">
              <input
                value={creatorId}
                onChange={(e) => setCreatorId(e.target.value)}
                placeholder="Your creator id"
                className="min-w-[120px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs font-mono text-white"
              />
              <input
                value={opponentCreatorId}
                onChange={(e) => setOpponentCreatorId(e.target.value)}
                placeholder="Opponent creator id"
                className="min-w-[120px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-white/60">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              Public battle (Pro)
            </label>
            <textarea
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              placeholder="Custom rules (Pro only)"
              rows={2}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!ready || proBusy}
                onClick={() => void createPro()}
                className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-40"
              >
                {proBusy ? "Creating…" : "Create Pro battle"}
              </button>
              <button
                type="button"
                disabled={!ready || tourneyBusy}
                onClick={() => void createTournament()}
                className="rounded-xl bg-fuchsia-700 px-4 py-2 text-xs font-bold text-white hover:bg-fuchsia-600 disabled:opacity-40"
              >
                {tourneyBusy ? "Creating…" : "Create tournament duel"}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <h3 className="text-sm font-bold text-white">Live battles</h3>
        {battles.length === 0 ? (
          <p className="mt-2 text-sm text-white/45">None active right now.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {battles.map((b) => (
              <li key={b.battleId}>
                <Link
                  href={`/battle/${encodeURIComponent(b.battleId)}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm hover:border-cyan-500/35"
                >
                  <span className="font-semibold text-white">[{b.mode}]</span>
                  <span className="text-white/55">{b.category}</span>
                  <span className="text-xs text-cyan-300/90">{b.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="text-sm font-bold text-white">Arena leaderboard</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[400px] text-left text-sm">
            <thead>
              <tr className="text-xs text-white/45">
                <th className="py-2">User</th>
                <th>Points</th>
                <th>Wins</th>
                <th>Champions</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.slice(0, 15).map((row) => (
                <tr key={row.userId} className="border-t border-white/10">
                  <td className="py-2 font-mono text-xs text-white/80">{row.userId.slice(0, 12)}…</td>
                  <td>{row.points}</td>
                  <td>{row.wins}</td>
                  <td>{row.championBadges}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-black/20 p-5 text-xs text-white/45">
        <p>
          Monetization: support ({BOOST_COINS}⭐ boost), paid votes ({VOTE_PACK_COINS}⭐/pack), VIP spectate (
          {VIP_ENTRY_COINS}⭐). Hybrid score = coins×0.4 + gifts×0.3 + votes×0.2 + AI×0.1.
        </p>
      </section>
    </div>
  )
}
