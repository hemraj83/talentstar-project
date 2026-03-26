"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useClientUserId } from "@/lib/useClientUserId"
import {
  BOOST_COINS,
  PRO_ENTRY_COINS,
  TOURNAMENT_ENTRY_COINS,
  VIP_ENTRY_COINS,
  VOTE_PACK_COINS,
} from "@/lib/battleConstants"
import { playerLabel, scaledViewerCount, scoreDiffPercent } from "@/lib/battleDisplay"
import type { BattleParticipant } from "@/lib/battleTypes"
import { useBattleRealtime } from "@/hooks/useBattleRealtime"
import BattlePlayer from "@/components/battle/BattlePlayer"
import BattleScoreBar from "@/components/battle/BattleScoreBar"
import GiftPanel from "@/components/battle/GiftPanel"

const BattleChat = dynamic(() => import("@/components/battle/BattleChat"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center rounded-2xl border border-white/10 bg-black/40 text-xs text-white/40">
      Loading chat…
    </div>
  ),
})

function fmtTime(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, "0")}`
}

export default function BattleLive({ battleId }: { battleId: string }) {
  const router = useRouter()
  const { userId, ready } = useClientUserId()
  const {
    battle,
    psychology,
    error,
    loading,
    refetch,
    transport,
    sendSupport,
    sendGift,
    sendVote,
  } = useBattleRealtime(battleId, userId, ready)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [supportSide, setSupportSide] = useState<"a" | "b">("a")
  const [msg, setMsg] = useState<string | null>(null)
  const [burst, setBurst] = useState(0)
  const [bumpA, setBumpA] = useState(false)
  const [bumpB, setBumpB] = useState(false)
  const endedNav = useRef(false)

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!battle || battle.status !== "ended" || endedNav.current) return
    endedNav.current = true
    const t = window.setTimeout(() => {
      router.replace(`/battle/result/${encodeURIComponent(battleId)}`)
    }, 2000)
    return () => window.clearTimeout(t)
  }, [battle?.status, battleId, router, battle])

  useEffect(() => {
    if (!battle) return
    setBumpA(true)
    const t = window.setTimeout(() => setBumpA(false), 450)
    return () => window.clearTimeout(t)
  }, [battle?.scores.sideA])

  useEffect(() => {
    if (!battle) return
    setBumpB(true)
    const t = window.setTimeout(() => setBumpB(false), 450)
    return () => window.clearTimeout(t)
  }, [battle?.scores.sideB])

  const urgencySec = useMemo(() => {
    if (!battle || battle.status !== "live" || !battle.liveEndsAtISO) return null
    return Math.max(0, Math.floor((Date.parse(battle.liveEndsAtISO) - nowTick) / 1000))
  }, [battle, nowTick])

  const liveUrgent = battle?.status === "live" && urgencySec !== null && urgencySec <= 10

  const pa = battle?.participants.find((p: BattleParticipant) => p.slot === "a")
  const pb = battle?.participants.find((p: BattleParticipant) => p.slot === "b")
  const mySlot = pa?.userId === userId ? "a" : pb?.userId === userId ? "b" : null

  const post = useCallback(
    async (url: string, body: Record<string, unknown>) => {
      if (!userId) return
      setMsg(null)
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, userId }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) setMsg(data.error ?? "Action failed")
      else await refetch()
    },
    [userId, refetch],
  )

  async function sendCoinsAction() {
    setMsg(null)
    const r = await sendSupport(supportSide, 40)
    if (!r.ok) setMsg(typeof r.error === "string" ? r.error : "Support failed")
  }

  async function sendGiftAction() {
    setBurst((b) => b + 1)
    setMsg(null)
    const r = await sendGift(supportSide)
    if (!r.ok) setMsg(typeof r.error === "string" ? r.error : "Gift failed")
  }

  async function sendVoteAction() {
    setMsg(null)
    const r = await sendVote(supportSide, 1)
    if (!r.ok) setMsg(typeof r.error === "string" ? r.error : "Vote failed")
  }

  if (loading && !battle) {
    return <div className="min-h-[60vh] animate-pulse rounded-2xl bg-gradient-to-b from-zinc-900/80 to-black" />
  }

  if (error === "not_found" || (!battle && !loading)) {
    return (
      <div className="rounded-2xl border border-white/10 p-10 text-center">
        <p className="text-white/70">Battle not found</p>
        <Link href="/battle" className="mt-4 inline-block text-amber-400 hover:underline">
          ← Lobby
        </Link>
      </div>
    )
  }

  if (!battle) return null

  const viewers = scaledViewerCount(battle)
  const diffPct = scoreDiffPercent(battle)
  const nearLoss =
    battle.status === "ended" &&
    userId &&
    battle.loserUserId === userId &&
    diffPct !== null &&
    diffPct < 3.5

  return (
    <div className="battle-live-root space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/45">
        <span className="rounded-full border border-red-500/50 bg-red-950/40 px-2 py-0.5 font-bold uppercase tracking-wider text-red-300 shadow-[0_0_16px_-4px_rgba(239,68,68,0.6)]">
          ● LIVE · {battle.mode}
          <span className="ml-2 text-[10px] font-normal text-white/50">
            {transport === "ws" ? "· WS" : "· poll"}
          </span>
        </span>
        <span className="text-amber-200/90">
          🔥 {viewers.toLocaleString()} watching now
        </span>
      </div>

      {battle.status === "live" && psychology?.nearWin && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 px-4 py-2 text-center text-sm text-amber-100">
          Too close to call — final pushes decide everything
        </div>
      )}

      {liveUrgent && (
        <div className="battle-countdown-urgent rounded-xl border border-red-500/60 bg-red-950/40 px-4 py-3 text-center text-sm font-bold text-red-100">
          Final {urgencySec}s 🔥 — Double support &amp; paid votes
        </div>
      )}

      {battle.status === "ended" && nearLoss && (
        <div className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-center text-sm text-white/85">
          You lost by {diffPct?.toFixed(1)}% 😮 — check results for rematch
        </div>
      )}

      {/* Top duel bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/50 p-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div className={`min-w-0 flex-1 transition-transform ${bumpA ? "battle-score-bump" : ""}`}>
          <BattlePlayer
            name={playerLabel(battle, "a")}
            score={battle.scores.sideA}
            align="left"
            accent="gold"
            participantMode={battle.participantMode === "team" ? "team" : "solo"}
            teamName={pa?.teamId ? `Team ${pa.teamId.slice(0, 6)}` : null}
            teamMembers={pa?.teamId ? ["You", "Ally", "Hype"] : undefined}
          />
        </div>
        <div className="flex shrink-0 flex-col items-center justify-center px-2">
          <span className="text-3xl font-black italic text-transparent bg-gradient-to-r from-amber-300 to-rose-500 bg-clip-text">
            VS
          </span>
          {battle.status === "countdown" && battle.countdownEndsAtISO && (
            <span className="mt-1 font-mono text-lg font-bold text-amber-300">
              {fmtTime((Date.parse(battle.countdownEndsAtISO) - nowTick) / 1000)}
            </span>
          )}
        </div>
        <div className={`min-w-0 flex-1 transition-transform ${bumpB ? "battle-score-bump" : ""}`}>
          <BattlePlayer
            name={playerLabel(battle, "b")}
            score={battle.scores.sideB}
            align="right"
            accent="red"
            participantMode={
              battle.participantMode === "ai"
                ? "ai"
                : battle.participantMode === "team"
                  ? "team"
                  : "solo"
            }
            aiLabel={battle.participantMode === "ai" ? battle.aiLabel : null}
            teamName={pb?.teamId ? `Team ${pb.teamId.slice(0, 6)}` : null}
            teamMembers={pb?.teamId ? ["Rival", "Crew"] : undefined}
          />
        </div>
      </div>

      {/* Timer strip */}
      {battle.status === "live" && battle.liveEndsAtISO && (
        <div
          className={`mx-auto max-w-md rounded-2xl border px-6 py-3 text-center ${
            liveUrgent
              ? "border-red-500/60 bg-red-950/50 shadow-[0_0_30px_-6px_rgba(239,68,68,0.55)]"
              : "border-amber-500/30 bg-amber-950/20"
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/45">Time left</div>
          <div
            className={`font-mono text-4xl font-black tabular-nums ${liveUrgent ? "text-red-300" : "text-amber-200"}`}
          >
            {fmtTime((Date.parse(battle.liveEndsAtISO) - nowTick) / 1000)}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_300px] xl:items-start">
        <div className="space-y-4">
          {/* Split screen */}
          <div className="grid min-h-[200px] grid-cols-2 gap-2 sm:min-h-[280px] sm:gap-3">
            <div className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-950/40 via-black to-black">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(245,197,66,0.12),transparent_50%)]" />
              <div className="absolute bottom-3 left-3 text-[10px] font-bold uppercase text-amber-200/80">
                Feed A
              </div>
              <div className="flex h-full items-center justify-center text-5xl opacity-30">🎤</div>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-950/40 via-black to-black">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(239,68,68,0.12),transparent_50%)]" />
              <div className="absolute bottom-3 right-3 text-[10px] font-bold uppercase text-rose-200/80">
                Feed B
              </div>
              <div className="flex h-full items-center justify-center text-5xl opacity-30">
                {battle.participantMode === "ai" ? "🤖" : "🎧"}
              </div>
            </div>
          </div>

          <BattleScoreBar
            sideA={battle.scores.sideA}
            sideB={battle.scores.sideB}
            labelLeft="Support A"
            labelRight="Support B"
            pulse={liveUrgent}
          />

          {(battle.status === "invited" || battle.status === "draft") && battle.entryFeeCoins > 0 && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-950/25 p-4">
              <p className="text-sm text-white/70">
                Entry: {battle.mode === "pro" ? PRO_ENTRY_COINS : TOURNAMENT_ENTRY_COINS} ⭐ each
              </p>
              <button
                type="button"
                disabled={!ready || !mySlot}
                onClick={() =>
                  void post(`/api/battles/${encodeURIComponent(battleId)}/entry`, {})
                }
                className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-sm font-bold text-black disabled:opacity-40"
              >
                Pay entry & start
              </button>
            </div>
          )}

          {battle.status === "live" && (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-3">
                <span className="text-xs text-white/50">Support side</span>
                <select
                  value={supportSide}
                  onChange={(e) => setSupportSide(e.target.value as "a" | "b")}
                  className="rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-sm text-white"
                >
                  <option value="a">Side A</option>
                  <option value="b">Side B</option>
                </select>
              </div>
              <GiftPanel
                disabled={!ready || !userId}
                burstKey={burst}
                onLike={() => setBurst((b) => b + 1)}
                onSendCoins={() => void sendCoinsAction()}
                onGift={() => void sendGiftAction()}
                onVote={() => void sendVoteAction()}
                onBoost={() => {
                  if (!mySlot) return
                  void post(`/api/battles/${encodeURIComponent(battleId)}/boost`, { side: mySlot })
                }}
              />
              <p className="text-center text-[10px] text-white/35">
                Boost {BOOST_COINS}⭐ · Vote packs {VOTE_PACK_COINS}⭐ · VIP {VIP_ENTRY_COINS}⭐
              </p>
            </>
          )}
        </div>

        <aside className="space-y-3">
          <BattleChat battleId={battleId} />
          {battle.status === "live" && (
            <button
              type="button"
              disabled={!ready || !userId}
              onClick={() =>
                void post(`/api/battles/${encodeURIComponent(battleId)}/vip`, {})
              }
              className="w-full rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-950/60 to-black py-2 text-xs font-semibold text-amber-200 disabled:opacity-40"
            >
              VIP spectate ({VIP_ENTRY_COINS} ⭐)
            </button>
          )}
        </aside>
      </div>

      {msg ? <p className="text-center text-xs text-red-300/90">{msg}</p> : null}

      <Link
        href="/battle"
        className="inline-block text-xs font-semibold text-white/40 hover:text-amber-200/90"
      >
        ← Back to Battle Arena
      </Link>
    </div>
  )
}
