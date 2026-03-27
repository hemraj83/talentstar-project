"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import type { ArenaBattle } from "@/lib/battleTypes"
import { formatCount } from "@/lib/format"
import { HomeSectionHeader } from "@/components/home/HomeSection"

function battleHeat(b: ArenaBattle): number {
  return (
    b.scores.sideA +
    b.scores.sideB +
    b.poolCoins / 50 +
    (b.audienceCount ?? 0) / 10
  )
}

function rankBattlesForHome(list: ArenaBattle[]): ArenaBattle[] {
  const liveish = new Set<ArenaBattle["status"]>(["live", "countdown", "matchmaking"])
  return [...list].sort((a, b) => {
    const aL = liveish.has(a.status) ? 1 : 0
    const bL = liveish.has(b.status) ? 1 : 0
    if (bL !== aL) return bL - aL
    return battleHeat(b) - battleHeat(a)
  })
}

export default function CompetitionBattlesRow() {
  const [battles, setBattles] = useState<ArenaBattle[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch("/api/battles", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { battles?: ArenaBattle[] }
        if (!cancelled) setBattles(data.battles ?? [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    const id = setInterval(() => {
      void fetch("/api/battles", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { battles?: ArenaBattle[] }) => setBattles(d.battles ?? []))
        .catch(() => {})
    }, 20_000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const top = useMemo(() => rankBattlesForHome(battles).slice(0, 3), [battles])

  return (
    <div className="space-y-4">
        <HomeSectionHeader
          emoji="🏆"
          title="Battles / Competitions"
          subtitle="Arena battles — scores update in real time. Tap a card to join."
          action={
            <Link
              href="/battle"
              className="rounded-xl border border-amber-500/25 bg-amber-950/30 px-4 py-2 text-sm font-semibold text-amber-100/95 transition hover:border-amber-400/50 ts-focus-ring"
            >
              See All
            </Link>
          }
        />

        {loading && top.length === 0 ? (
          <div className="rounded-2xl border border-white/5 p-8 text-center text-sm text-white/50">
            Loading battles…
          </div>
        ) : top.length === 0 ? (
          <Link
            href="/battle"
            className="block rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-950/30 to-orange-950/20 p-8 text-center transition hover:border-amber-400/40"
          >
            <p className="text-sm font-semibold text-white">No active battles right now</p>
            <p className="mt-2 text-xs text-white/55">Open Battle Arena to compete or spectate.</p>
          </Link>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
            {top.map((b) => (
              <BattleSpotlightCard key={b.battleId} battle={b} />
            ))}
          </div>
        )}
    </div>
  )
}

function BattleSpotlightCard({ battle }: { battle: ArenaBattle }) {
  const isLive = battle.status === "live" || battle.status === "countdown"
  const { sideA, sideB } = battle.scores

  return (
    <Link
      href="/battle"
      className="group ts-focus-ring block"
      aria-label={`Battle ${battle.mode} ${battle.category}`}
    >
      <article className="overflow-hidden rounded-2xl transition duration-200 hover:bg-white/[0.04]">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-gradient-to-br from-amber-950/90 via-zinc-900 to-[#0a0a0b] ring-1 ring-white/10">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(251,191,36,0.15),_transparent_55%)]" />
          <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1.5">
            {isLive ? (
              <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                LIVE
              </span>
            ) : (
              <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white/90">
                {battle.status}
              </span>
            )}
            <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100/90">
              {battle.mode.toUpperCase()}
            </span>
          </div>

          <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              <span className="text-4xl font-black tabular-nums tracking-tight text-white drop-shadow-lg sm:text-5xl">
                {Math.round(sideA)}
              </span>
              <span className="text-lg font-bold text-white/40">—</span>
              <span className="text-4xl font-black tabular-nums tracking-tight text-amber-200 drop-shadow-lg sm:text-5xl">
                {Math.round(sideB)}
              </span>
            </div>
            <p className="mt-2 line-clamp-1 text-xs font-semibold uppercase tracking-wide text-white/70">
              {battle.category.replace(/_/g, " ")}
            </p>
            <p className="mt-1 text-[11px] text-white/45">
              Pool {formatCount(battle.poolCoins)} coins · {formatCount(battle.audienceCount)} watching
            </p>
          </div>
        </div>
        <div className="mt-2 px-0.5">
          <p className="line-clamp-1 text-sm font-bold text-white group-hover:text-amber-100">
            Arena battle · {battle.category}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">Tap to open Battle Arena</p>
        </div>
      </article>
    </Link>
  )
}
