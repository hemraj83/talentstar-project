"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { FaShare, FaTrophy, FaUserPlus } from "react-icons/fa"
import { QUICK_REWARD_COINS } from "@/lib/battleConstants"
import { playerLabel, scoreDiffPercent } from "@/lib/battleDisplay"
import { useClientUserId } from "@/lib/useClientUserId"
import type { ArenaBattle } from "@/lib/battleTypes"

export default function BattleResult({ battleId }: { battleId: string }) {
  const router = useRouter()
  const { userId, ready } = useClientUserId()
  const [battle, setBattle] = useState<ArenaBattle | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/battles/${encodeURIComponent(battleId)}`, { cache: "no-store" })
    if (!res.ok) {
      setErr("not_found")
      setBattle(null)
      setLoading(false)
      return
    }
    const data = (await res.json()) as { battle?: ArenaBattle }
    setBattle(data.battle ?? null)
    setErr(null)
    setLoading(false)
  }, [battleId])

  useEffect(() => {
    void load()
  }, [load])

  async function rematch() {
    if (!userId) return
    const res = await fetch(`/api/battles/${encodeURIComponent(battleId)}/rematch-double`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    })
    const data = (await res.json()) as { battle?: ArenaBattle; error?: string }
    if (!res.ok || !data.battle?.battleId) return
    router.push(`/battle/${encodeURIComponent(data.battle.battleId)}`)
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-32 w-32 animate-pulse rounded-full bg-gradient-to-br from-amber-900/40 to-red-950/40" />
      </div>
    )
  }

  if (err || !battle) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
        <p className="text-white/60">Battle not found</p>
        <Link href="/battle" className="text-amber-400 hover:underline">
          ← Lobby
        </Link>
      </div>
    )
  }

  if (battle.status !== "ended") {
    return (
      <div className="space-y-4 text-center">
        <p className="text-white/70">This battle hasn&apos;t finished yet.</p>
        <Link
          href={`/battle/${encodeURIComponent(battleId)}`}
          className="inline-block rounded-xl bg-amber-600 px-6 py-2 text-sm font-bold text-black"
        >
          Go to live room
        </Link>
      </div>
    )
  }

  const pa = battle.participants.find((p) => p.slot === "a")
  const pb = battle.participants.find((p) => p.slot === "b")
  const winnerSlot: "a" | "b" | null =
    battle.winnerUserId && pa?.userId === battle.winnerUserId
      ? "a"
      : battle.winnerUserId && pb?.userId === battle.winnerUserId
        ? "b"
        : null
  const winnerName = winnerSlot ? playerLabel(battle, winnerSlot) : "—"
  const diff = scoreDiffPercent(battle)
  const coinsEarned =
    battle.mode === "quick" && battle.winnerUserId === userId ? QUICK_REWARD_COINS : battle.mode !== "quick" ? "See wallet" : 0

  const w = battle.winnerUserId === pa?.userId ? pa : pb

  return (
    <div className="battle-result-enter mx-auto max-w-lg space-y-8 px-4 py-10 text-center">
      <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-amber-400/30 to-red-600/20 blur-2xl battle-result-glow" />
        <FaTrophy className="relative text-6xl text-amber-400 drop-shadow-[0_0_24px_rgba(245,197,66,0.6)]" />
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400/90">Winner</p>
        <h1 className="mt-2 text-3xl font-black text-white">{winnerName}</h1>
        {battle.winnerUserId === userId ? (
          <p className="mt-2 text-lg font-bold text-amber-300">
            +{typeof coinsEarned === "number" ? `${coinsEarned} ⭐` : coinsEarned}
          </p>
        ) : (
          <p className="mt-2 text-sm text-white/50">
            {diff !== null ? `Margin: ${diff.toFixed(1)}%` : ""}
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-black/50 p-4 text-left text-sm">
        <div>
          <div className="text-[10px] uppercase text-white/40">Coins support</div>
          <div className="font-mono text-white">{w?.coinsSupport ?? 0}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-white/40">Votes</div>
          <div className="font-mono text-white">{w?.votes ?? 0}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-white/40">Engagement</div>
          <div className="font-mono text-white">{w?.aiPerformanceScore ?? 0}</div>
        </div>
      </div>

      {diff !== null && diff < 4 && battle.loserUserId === userId ? (
        <p className="text-sm text-amber-200/90">You lost by {diff.toFixed(1)}% 😮</p>
      ) : null}

      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          disabled={!ready || !userId}
          onClick={() => void rematch()}
          className="rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-6 py-3 text-sm font-bold text-white disabled:opacity-40"
        >
          Rematch
        </button>
        <button
          type="button"
          onClick={() => {
            if (typeof navigator !== "undefined" && navigator.share) {
              void navigator.share({ title: "TalentStar Battle", url: window.location.href })
            }
          }}
          className="flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-white/85 hover:bg-white/5"
        >
          <FaShare /> Share
        </button>
        <Link
          href="/profile/talentkid"
          className="flex items-center gap-2 rounded-xl border border-amber-500/30 px-5 py-3 text-sm font-semibold text-amber-200/90 hover:bg-amber-950/30"
        >
          <FaUserPlus /> Follow
        </Link>
      </div>

      <Link href="/battle" className="inline-block text-xs text-white/40 hover:text-amber-200/90">
        ← Battle Arena
      </Link>
    </div>
  )
}
