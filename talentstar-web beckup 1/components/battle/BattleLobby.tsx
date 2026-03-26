"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { FaFire } from "react-icons/fa"
import type { ArenaBattle } from "@/lib/battleTypes"
import type { TalentCategory } from "@/lib/types"
import {
  PRO_ENTRY_COINS,
  TOURNAMENT_ENTRY_COINS,
} from "@/lib/battleConstants"
import { playerLabel, scaledViewerCount } from "@/lib/battleDisplay"
import { useClientUserId } from "@/lib/useClientUserId"
import BattleCard from "@/components/battle/BattleCard"

type Tab = "quick" | "pro" | "tournament" | "live"

const CATEGORIES: TalentCategory[] = ["singing", "dance", "magic", "comedy"]

export default function BattleLobby() {
  const router = useRouter()
  const { userId, ready } = useClientUserId()
  const [tab, setTab] = useState<Tab>("quick")
  const [battles, setBattles] = useState<ArenaBattle[]>([])
  const [category, setCategory] = useState<TalentCategory>("singing")
  const [opponentUserId, setOpponentUserId] = useState("")
  const [creatorId, setCreatorId] = useState("c1")
  const [opponentCreatorId, setOpponentCreatorId] = useState("c2")
  const [isPublic, setIsPublic] = useState(true)
  const [rulesText, setRulesText] = useState("")
  const [msg, setMsg] = useState<string | null>(null)
  const [proBusy, setProBusy] = useState(false)
  const [tourneyBusy, setTourneyBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch("/api/battles", { cache: "no-store" })
    if (res.ok) {
      const data = (await res.json()) as { battles?: ArenaBattle[] }
      setBattles(data.battles ?? [])
    }
  }, [])

  useEffect(() => {
    void load()
    const id = setInterval(() => void load(), 20_000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    router.prefetch("/battle/match")
  }, [router])

  const liveBattles = useMemo(
    () => battles.filter((b) => ["matchmaking", "invited", "countdown", "live"].includes(b.status)),
    [battles],
  )

  async function createPro() {
    if (!ready || !userId) return
    const opp = opponentUserId.trim()
    if (!opp) {
      setMsg("Enter opponent user id")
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
      if (data.battle?.battleId) router.push(`/battle/${encodeURIComponent(data.battle.battleId)}`)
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
      if (data.battle?.battleId) router.push(`/battle/${encodeURIComponent(data.battle.battleId)}`)
    } finally {
      setTourneyBusy(false)
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "quick", label: "Quick" },
    { id: "pro", label: "Pro" },
    { id: "tournament", label: "Tournament" },
    { id: "live", label: "Live Now 🔴" },
  ]

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-3xl" aria-hidden>
            ⚔️
          </span>
          <h1 className="bg-gradient-to-r from-amber-200 via-amber-400 to-rose-500 bg-clip-text text-3xl font-black tracking-tight text-transparent sm:text-4xl">
            Battle Arena
          </h1>
        </div>
        <p className="max-w-2xl text-sm text-white/50">
          Real-time duels, hybrid scoring, and audience monetization — built for retention and spectacle.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${
              tab === t.id
                ? "bg-gradient-to-r from-amber-600/40 to-red-600/30 text-white shadow-[0_0_24px_-8px_rgba(239,68,68,0.4)]"
                : "text-white/45 hover:text-white/80"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(tab === "quick" || tab === "pro" || tab === "tournament") && (
        <section className="space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-white/40">Start battle</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <BattleCard
              title="Quick Battle"
              subtitle="Free · 1–3 min · Viral matchmaking in your category."
              badge="Free"
              accent="gold"
              cta="Start"
              href={`/battle/match?category=${encodeURIComponent(category)}`}
            />
            <BattleCard
              title="Pro Battle"
              subtitle={`${PRO_ENTRY_COINS} ⭐ each · Up to 15 min · Invite duel · 70/30 prize split.`}
              badge="Paid"
              accent="red"
              cta="Start Pro Battle"
              onAction={() => setTab("pro")}
            />
            <BattleCard
              title="Tournament"
              subtitle={`${TOURNAMENT_ENTRY_COINS} ⭐ entry · Multi-round framing · Premium pool.`}
              badge="Premium"
              accent="violet"
              cta="Join Tournament"
              href="/battle/tournament"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-white/45">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TalentCategory)}
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {tab === "pro" && (
        <section className="rounded-2xl border border-rose-500/25 bg-gradient-to-br from-rose-950/30 to-black/80 p-6">
          <h3 className="text-sm font-bold text-white">Pro battle setup</h3>
          <p className="mt-1 text-xs text-white/50">
            Requires creator IDs + trust score. Share your session id with your opponent.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              value={opponentUserId}
              onChange={(e) => setOpponentUserId(e.target.value)}
              placeholder="Opponent user id"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              value={creatorId}
              onChange={(e) => setCreatorId(e.target.value)}
              placeholder="Your creator id"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              value={opponentCreatorId}
              onChange={(e) => setOpponentCreatorId(e.target.value)}
              placeholder="Opponent creator id"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-white/60">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              Public listing
            </label>
          </div>
          <textarea
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
            placeholder="Custom rules (optional)"
            rows={2}
            className="mt-3 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white"
          />
          <button
            type="button"
            disabled={!ready || proBusy}
            onClick={() => void createPro()}
            className="mt-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-6 py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            {proBusy ? "Creating…" : "Launch Pro battle"}
          </button>
        </section>
      )}

      {tab === "tournament" && (
        <section className="rounded-2xl border border-violet-500/25 bg-gradient-to-br from-violet-950/30 to-black/80 p-6">
          <h3 className="text-sm font-bold text-white">Tournament duel</h3>
          <p className="mt-1 text-xs text-white/50">2-player duel scaffold · Bracket view on tournament page.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              value={opponentUserId}
              onChange={(e) => setOpponentUserId(e.target.value)}
              placeholder="Opponent user id"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              value={creatorId}
              onChange={(e) => setCreatorId(e.target.value)}
              placeholder="Your creator id"
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              value={opponentCreatorId}
              onChange={(e) => setOpponentCreatorId(e.target.value)}
              placeholder="Opponent creator id"
              className="sm:col-span-2 rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!ready || tourneyBusy}
              onClick={() => void createTournament()}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 text-sm font-bold text-white disabled:opacity-40"
            >
              {tourneyBusy ? "Creating…" : "Create tournament duel"}
            </button>
            <Link
              href="/battle/tournament"
              className="rounded-xl border border-white/15 px-6 py-3 text-sm font-semibold text-white/80 hover:bg-white/5"
            >
              Open bracket
            </Link>
          </div>
        </section>
      )}

      <section className="space-y-3">
          <div className="flex items-center gap-2">
            <FaFire className="text-red-500" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-white/80">Live battles</h2>
          </div>
          {liveBattles.length === 0 ? (
            <p className="text-sm text-white/40">No live battles right now. Start a Quick match!</p>
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-2 pt-1 [scrollbar-width:thin]">
              {liveBattles.map((b) => (
                <div
                  key={b.battleId}
                  className="min-w-[280px] shrink-0 snap-start rounded-2xl border border-red-500/35 bg-black/50 p-4 shadow-[0_0_30px_-10px_rgba(239,68,68,0.35)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-red-600/30 px-2 py-0.5 text-[10px] font-bold uppercase text-red-200">
                      Live
                    </span>
                    <span className="text-[10px] text-white/40">
                      {scaledViewerCount(b).toLocaleString()} viewers
                    </span>
                  </div>
                  <div className="mt-3 text-sm font-bold text-white">
                    {playerLabel(b, "a")} <span className="text-white/35">vs</span> {playerLabel(b, "b")}
                  </div>
                  <div className="mt-1 text-xs text-white/45">{b.category}</div>
                  <Link
                    href={`/battle/${encodeURIComponent(b.battleId)}`}
                    className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-amber-500 to-red-600 py-2.5 text-xs font-bold text-black"
                  >
                    Join
                  </Link>
                </div>
              ))}
            </div>
          )}
      </section>

      {ready && userId ? (
        <p className="font-mono text-[10px] text-white/30">
          Session id: {userId}{" "}
          <button
            type="button"
            className="text-amber-500/90 underline"
            onClick={() => void navigator.clipboard.writeText(userId)}
          >
            copy
          </button>
        </p>
      ) : null}

      {msg ? <p className="text-sm text-amber-200/90">{msg}</p> : null}
    </div>
  )
}
