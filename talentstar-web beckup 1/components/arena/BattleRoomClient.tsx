"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import type { ArenaBattle } from "@/lib/battleTypes"
import {
  BOOST_COINS,
  PRO_ENTRY_COINS,
  TOURNAMENT_ENTRY_COINS,
  VIP_ENTRY_COINS,
  VOTE_PACK_COINS,
} from "@/lib/battleConstants"
import { useClientUserId } from "@/lib/useClientUserId"

type PsychologyPayload = {
  nearWin: boolean
  urgencySeconds: number | null
}

function fmtTime(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, "0")}`
}

function sideLabel(b: ArenaBattle, slot: "a" | "b") {
  const p = b.participants.find((x) => x.slot === slot)
  if (!p) return slot.toUpperCase()
  if (b.participantMode === "ai" && slot === "b" && b.aiLabel) return b.aiLabel
  return p.userId.slice(0, 10) + "…"
}

export default function BattleRoomClient({ battleId }: { battleId: string }) {
  const { userId, ready } = useClientUserId()
  const [battle, setBattle] = useState<ArenaBattle | null>(null)
  const [psychology, setPsychology] = useState<PsychologyPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [supportSide, setSupportSide] = useState<"a" | "b">("a")
  const [supportCoins, setSupportCoins] = useState(25)
  const [votePacks, setVotePacks] = useState(1)
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const [nowTick, setNowTick] = useState(() => Date.now())

  const load = useCallback(async () => {
    const res = await fetch(`/api/battles/${encodeURIComponent(battleId)}`, { cache: "no-store" })
    if (!res.ok) {
      if (res.status === 404) setErr("Battle not found")
      else setErr("Could not load battle")
      setBattle(null)
      return
    }
    const data = (await res.json()) as {
      battle?: ArenaBattle
      psychology?: PsychologyPayload
      error?: string
    }
    setErr(null)
    if (data.battle) setBattle(data.battle)
    if (data.psychology) setPsychology(data.psychology)
  }, [battleId])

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

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!battle) return
    if (!["matchmaking", "invited", "countdown", "live"].includes(battle.status)) return
    const ms = battle.status === "live" ? 2500 : 4000
    const t = setInterval(() => void load(), ms)
    return () => clearInterval(t)
  }, [battle?.status, load, battle])

  const totalScore = (battle?.scores.sideA ?? 0) + (battle?.scores.sideB ?? 0)
  const pctA =
    totalScore > 0 ? Math.round(((battle?.scores.sideA ?? 0) / totalScore) * 1000) / 10 : 50
  const pctB = Math.round((1000 - pctA * 10) / 10) / 10

  const urgencySec = useMemo(() => {
    if (!battle || battle.status !== "live" || !battle.liveEndsAtISO) return null
    return Math.max(0, Math.floor((Date.parse(battle.liveEndsAtISO) - nowTick) / 1000))
  }, [battle, nowTick])

  const socialWatchers = useMemo(() => {
    if (!battle) return 0
    const base = battle.audienceCount
    return Math.max(1200, base * 420 + 2400 + (battle.battleId.length % 7) * 80)
  }, [battle])

  const endedCloseLoss = useMemo(() => {
    if (!battle || battle.status !== "ended" || !userId || !battle.winnerUserId) return false
    if (battle.winnerUserId === userId) return false
    const sa = battle.scores.sideA
    const sb = battle.scores.sideB
    const hi = Math.max(sa, sb)
    const lo = Math.min(sa, sb)
    if (hi <= 0) return false
    return (hi - lo) / hi < 0.05
  }, [battle, userId])

  async function postJson(url: string, body: Record<string, unknown>) {
    setActionMsg(null)
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      setActionMsg(data.error ?? "Request failed")
      return
    }
    setActionMsg("Done")
    await load()
  }

  async function payEntry() {
    if (!userId) return
    await postJson(`/api/battles/${encodeURIComponent(battleId)}/entry`, { userId })
  }

  async function sendSupport() {
    if (!userId) return
    await postJson(`/api/battles/${encodeURIComponent(battleId)}/support`, {
      userId,
      side: supportSide,
      coins: supportCoins,
    })
  }

  async function sendVotes() {
    if (!userId) return
    await postJson(`/api/battles/${encodeURIComponent(battleId)}/vote`, {
      userId,
      side: supportSide,
      packs: votePacks,
    })
  }

  async function sendBoost(side: "a" | "b") {
    if (!userId) return
    await postJson(`/api/battles/${encodeURIComponent(battleId)}/boost`, { userId, side })
  }

  async function sendVip() {
    if (!userId) return
    await postJson(`/api/battles/${encodeURIComponent(battleId)}/vip`, { userId })
  }

  async function rematchDouble() {
    if (!userId) return
    setActionMsg(null)
    const res = await fetch(
      `/api/battles/${encodeURIComponent(battleId)}/rematch-double`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      },
    )
    const data = (await res.json().catch(() => ({}))) as { battle?: ArenaBattle; error?: string }
    if (!res.ok) {
      setActionMsg(data.error ?? "Rematch failed")
      return
    }
    if (data.battle?.battleId) {
      window.location.href = `/battle/${encodeURIComponent(data.battle.battleId)}`
    }
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
  }

  if (err || !battle) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-white/80">{err ?? "Not found"}</p>
        <Link href="/battle" className="mt-4 inline-block text-sm font-semibold text-cyan-300 hover:underline">
          ← Back to Arena
        </Link>
      </div>
    )
  }

  const pa = battle.participants.find((p) => p.slot === "a")
  const pb = battle.participants.find((p) => p.slot === "b")
  const isParticipant = Boolean(userId && (pa?.userId === userId || pb?.userId === userId))
  const mySlot = pa?.userId === userId ? "a" : pb?.userId === userId ? "b" : null
  const liveUrgent = battle.status === "live" && urgencySec !== null && urgencySec <= 10

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/battle" className="text-xs font-semibold text-cyan-300/90 hover:underline">
            ← Arena
          </Link>
          <h1 className="mt-2 text-xl font-extrabold text-white sm:text-2xl">
            [{battle.mode.toUpperCase()}] {battle.category}
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Status: <span className="text-white/80">{battle.status}</span>
            {battle.tournamentRound ? (
              <span className="ml-2 rounded-lg bg-violet-500/20 px-2 py-0.5 text-xs text-violet-200">
                {battle.tournamentRound}
              </span>
            ) : null}
          </p>
        </div>
        <div className="rounded-xl border border-orange-500/30 bg-orange-950/25 px-4 py-2 text-right text-xs text-orange-100/90">
          <div className="font-bold">🔥 {socialWatchers.toLocaleString()} watching now</div>
          <div className="text-[10px] text-white/40">Social proof (scaled)</div>
        </div>
      </div>

      {battle.status === "live" && psychology?.nearWin && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm text-amber-100">
          <span className="font-bold">Too close to call</span> — scores within 3%. Every vote counts.
        </div>
      )}

      {liveUrgent && (
        <div className="animate-pulse rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-sm font-semibold text-rose-100">
          Final {urgencySec}s — double support now · paid votes move the meter fastest
        </div>
      )}

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-cyan-950/40 to-black/60 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-cyan-300/80">Side A</div>
          <div className="mt-1 text-lg font-bold text-white">{sideLabel(battle, "a")}</div>
          <div className="mt-4 text-4xl font-black tabular-nums text-cyan-200">
            {battle.scores.sideA.toFixed(1)}
          </div>
          {battle.scores.breakdown && (
            <p className="mt-2 text-[11px] text-white/45">
              c {battle.scores.breakdown.a.coins.toFixed(0)} · g {battle.scores.breakdown.a.gifts} · v{" "}
              {battle.scores.breakdown.a.votes.toFixed(1)} · AI {battle.scores.breakdown.a.ai.toFixed(0)}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-fuchsia-500/25 bg-gradient-to-br from-fuchsia-950/40 to-black/60 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-fuchsia-300/80">Side B</div>
          <div className="mt-1 text-lg font-bold text-white">{sideLabel(battle, "b")}</div>
          <div className="mt-4 text-4xl font-black tabular-nums text-fuchsia-200">
            {battle.scores.sideB.toFixed(1)}
          </div>
          {battle.scores.breakdown && (
            <p className="mt-2 text-[11px] text-white/45">
              c {battle.scores.breakdown.b.coins.toFixed(0)} · g {battle.scores.breakdown.b.gifts} · v{" "}
              {battle.scores.breakdown.b.votes.toFixed(1)} · AI {battle.scores.breakdown.b.ai.toFixed(0)}
            </p>
          )}
        </div>
      </section>

      <div className="space-y-2">
        <div className="flex justify-between text-xs text-white/50">
          <span>Support bar</span>
          <span>
            {pctA}% · {pctB}%
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-fuchsia-500 transition-[width] duration-500"
            style={{ width: `${pctA}%` }}
          />
        </div>
      </div>

      {battle.status === "countdown" && battle.countdownEndsAtISO && (
        <div className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-center text-sm text-white/80">
          Starting in{" "}
          <span className="font-mono font-bold text-amber-200">
            {fmtTime(Math.max(0, (Date.parse(battle.countdownEndsAtISO) - nowTick) / 1000))}
          </span>
        </div>
      )}

      {battle.status === "live" && battle.liveEndsAtISO && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-3">
          <span className="text-sm text-white/60">Time left</span>
          <span
            className={`font-mono text-2xl font-bold tabular-nums ${
              liveUrgent ? "text-rose-300 animate-pulse" : "text-white"
            }`}
          >
            {fmtTime((Date.parse(battle.liveEndsAtISO) - nowTick) / 1000)}
          </span>
        </div>
      )}

      {(battle.status === "invited" || battle.status === "draft") && battle.entryFeeCoins > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-5">
          <h3 className="text-sm font-bold text-white">Pay entry</h3>
          <p className="mt-1 text-xs text-white/55">
            {battle.mode === "pro" ? PRO_ENTRY_COINS : TOURNAMENT_ENTRY_COINS} ⭐ each · Pool builds for
            payout.
          </p>
          <button
            type="button"
            disabled={!ready || !isParticipant}
            onClick={() => void payEntry()}
            className="mt-3 rounded-xl bg-amber-600 px-5 py-2 text-sm font-bold text-white hover:bg-amber-500 disabled:opacity-40"
          >
            Pay entry &amp; lock in
          </button>
          {!isParticipant && (
            <p className="mt-2 text-xs text-white/45">Only listed competitors can pay.</p>
          )}
        </div>
      )}

      {battle.status === "live" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">Audience &amp; monetization</h3>
          <div className="flex flex-wrap gap-3">
            <label className="text-xs text-white/50">
              Side
              <select
                value={supportSide}
                onChange={(e) => setSupportSide(e.target.value as "a" | "b")}
                className="ml-2 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-sm text-white"
              >
                <option value="a">A</option>
                <option value="b">B</option>
              </select>
            </label>
            <label className="text-xs text-white/50">
              Support (coins)
              <input
                type="number"
                min={1}
                value={supportCoins}
                onChange={(e) => setSupportCoins(Math.max(1, Number(e.target.value) || 1))}
                className="ml-2 w-24 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-sm text-white"
              />
            </label>
            <button
              type="button"
              disabled={!ready || !userId}
              onClick={() => void sendSupport()}
              className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40"
            >
              Send support
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-white/50">
              Paid vote packs ({VOTE_PACK_COINS} ⭐ / pack = 1 vote)
              <input
                type="number"
                min={1}
                value={votePacks}
                onChange={(e) => setVotePacks(Math.max(1, Number(e.target.value) || 1))}
                className="ml-2 w-20 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-sm text-white"
              />
            </label>
            <button
              type="button"
              disabled={!ready || !userId}
              onClick={() => void sendVotes()}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-40"
            >
              Buy votes
            </button>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={!ready || !userId || mySlot !== "a"}
              onClick={() => void sendBoost("a")}
              className="rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-3 py-2 text-xs font-semibold text-cyan-100 disabled:opacity-40"
            >
              Boost side A ({BOOST_COINS} ⭐)
            </button>
            <button
              type="button"
              disabled={!ready || !userId || mySlot !== "b"}
              onClick={() => void sendBoost("b")}
              className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-950/30 px-3 py-2 text-xs font-semibold text-fuchsia-100 disabled:opacity-40"
            >
              Boost side B ({BOOST_COINS} ⭐)
            </button>
            <button
              type="button"
              disabled={!ready || !userId}
              onClick={() => void sendVip()}
              className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-100 disabled:opacity-40"
            >
              VIP spectate ({VIP_ENTRY_COINS} ⭐)
            </button>
          </div>
        </div>
      )}

      {battle.status === "ended" && (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/25 p-5">
          <div className="text-sm font-bold text-emerald-100">Winner</div>
          <div className="mt-1 font-mono text-lg text-white">
            {battle.winnerUserId?.slice(0, 14)}…
          </div>
          {endedCloseLoss && (
            <p className="mt-3 text-sm text-amber-200/90">
              You lost by under 5% — up for a double-or-nothing rematch?
            </p>
          )}
          {(battle.mode === "tournament" || battle.mode === "pro") && (
            <button
              type="button"
              disabled={!ready || !userId || !isParticipant}
              onClick={() => void rematchDouble()}
              className="mt-4 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-500 disabled:opacity-40"
            >
              Double or nothing rematch (tournament duel)
            </button>
          )}
        </div>
      )}

      {actionMsg ? <p className="text-xs text-amber-200/90">{actionMsg}</p> : null}

      {battle.rulesText ? (
        <div className="rounded-xl border border-white/10 bg-black/20 p-4 text-xs text-white/55">
          <span className="font-semibold text-white/75">Rules: </span>
          {battle.rulesText}
        </div>
      ) : null}
    </div>
  )
}
