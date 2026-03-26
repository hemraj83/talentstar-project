"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { useCallback, useEffect, useState } from "react"
import type { ArenaBattle, BattleLbRow } from "@/lib/battleTypes"
import { playerLabel } from "@/lib/battleDisplay"

/** Visual bracket (4 slots → final) — pairs from active tournament battles when available. */
export default function TournamentBracket() {
  const [battles, setBattles] = useState<ArenaBattle[]>([])
  const [leaderboard, setLeaderboard] = useState<BattleLbRow[]>([])

  const load = useCallback(async () => {
    const res = await fetch("/api/battles", { cache: "no-store" })
    if (!res.ok) return
    const data = (await res.json()) as { battles?: ArenaBattle[]; leaderboard?: BattleLbRow[] }
    setBattles(data.battles ?? [])
    setLeaderboard(data.leaderboard ?? [])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const tourney = battles.filter((b) => b.mode === "tournament")

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-xl font-black text-white">Tournament bracket</h2>
        <p className="mt-1 text-sm text-white/50">
          Round 1 → Quarter → Semi → Final · Progression tracked per duel (scaffold).
        </p>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="flex min-w-[720px] items-center justify-between gap-4 px-2">
          <BracketRound title="Round 1" accent="border-amber-500/40">
            <MatchCard label="M1" battle={tourney[0]} />
            <MatchCard label="M2" battle={tourney[1]} />
          </BracketRound>
          <div className="h-px w-8 shrink-0 bg-gradient-to-r from-amber-500/50 to-red-500/50" />
          <BracketRound title="Semi" accent="border-rose-500/40">
            <MatchCard label="S1" placeholder="Awaiting" />
            <MatchCard label="S2" placeholder="Awaiting" />
          </BracketRound>
          <div className="h-px w-8 shrink-0 bg-gradient-to-r from-rose-500/50 to-red-600/50" />
          <BracketRound title="Final" accent="border-red-500/50">
            <MatchCard label="Final" placeholder="Champion" highlight />
          </BracketRound>
        </div>
      </div>

      <section className="rounded-2xl border border-white/10 bg-black/40 p-5">
        <h3 className="text-sm font-bold text-white">Arena leaderboard</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[400px] text-left text-sm">
            <thead>
              <tr className="text-xs text-white/40">
                <th className="py-2">Competitor</th>
                <th>Points</th>
                <th>Wins</th>
                <th>Champions</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.slice(0, 12).map((row) => (
                <tr key={row.userId} className="border-t border-white/10">
                  <td className="py-2 font-mono text-xs text-amber-100/90">{row.userId.slice(0, 14)}…</td>
                  <td className="font-mono text-white/90">{row.points}</td>
                  <td>{row.wins}</td>
                  <td>{row.championBadges}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link
          href="/battle"
          className="mt-4 inline-block text-xs font-semibold text-amber-400/90 hover:underline"
        >
          ← Create duel from Battle Arena
        </Link>
      </section>
    </div>
  )
}

function BracketRound({
  title,
  children,
  accent,
}: {
  title: string
  children: ReactNode
  accent: string
}) {
  return (
    <div className={`flex flex-1 flex-col gap-4 rounded-2xl border bg-black/30 p-4 ${accent}`}>
      <div className="text-center text-[10px] font-bold uppercase tracking-widest text-white/45">
        {title}
      </div>
      {children}
    </div>
  )
}

function MatchCard({
  label,
  battle,
  placeholder,
  highlight,
}: {
  label: string
  battle?: ArenaBattle
  placeholder?: string
  highlight?: boolean
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-3 text-xs ${
        highlight
          ? "border-red-500/50 bg-gradient-to-br from-red-950/40 to-black shadow-[0_0_24px_-8px_rgba(239,68,68,0.35)]"
          : "border-white/10 bg-white/[0.03]"
      }`}
    >
      <div className="text-[10px] font-bold text-white/40">{label}</div>
      {battle ? (
        <>
          <div className="mt-2 font-semibold text-white">
            {playerLabel(battle, "a")} vs {playerLabel(battle, "b")}
          </div>
          <div className="mt-1 text-white/45">{battle.status}</div>
          <Link
            href={`/battle/${encodeURIComponent(battle.battleId)}`}
            className="mt-2 inline-block text-amber-400/90 hover:underline"
          >
            Open →
          </Link>
        </>
      ) : (
        <div className="mt-2 text-white/35">{placeholder}</div>
      )}
    </div>
  )
}
