"use client"

import Link from "next/link"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { FaAd, FaBolt, FaCrown, FaFire } from "react-icons/fa"
import { creators, videos } from "@/data/videos"
import { formatCount } from "@/lib/format"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

const widgetCardBase =
  "min-h-[120px] rounded-xl bg-neutral-900 p-3 text-sm text-white/85 ring-1 ring-white/[0.06]"

function WidgetCard({
  title,
  children,
  className = "",
}: {
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`${widgetCardBase} ${className}`.trim()}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-white/55">{title}</div>
      <div className="mt-2">{children}</div>
    </div>
  )
}

/**
 * Compact right rail for home feed (lg+): trending, wallet, sponsored, leaderboard.
 * Parent applies sticky + max-height + overflow for YouTube-style scroll.
 */
export default function RightWidgets() {
  const [wallet, setWallet] = useState<{ balance: number; earning?: number } | null>(null)

  useEffect(() => {
    let mounted = true
    fetch("/api/wallet", { credentials: CREDENTIALS_INCLUDE })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { balance?: number; balances?: { earning?: number } } | null) => {
        if (!mounted || !d) return
        setWallet({
          balance: Number(d.balance ?? 0),
          earning: Number(d.balances?.earning ?? 0),
        })
      })
      .catch(() => {
        if (mounted) setWallet(null)
      })
    return () => {
      mounted = false
    }
  }, [])

  const leaderboard = useMemo(
    () =>
      [...creators]
        .sort((a, b) => b.followers - a.followers)
        .slice(0, 3)
        .map((c, i) => ({ ...c, rank: i + 1 })),
    [],
  )

  return (
    <div className="space-y-4">
      <WidgetCard title="Trending Now">
        <ul className="space-y-1 text-[12px] leading-snug text-white/80">
          <li>
            <Link
              href="/trending"
              className="flex items-center gap-2 rounded-lg px-1 py-0.5 transition hover:bg-white/5 hover:text-[var(--ts-primary)]"
            >
              <FaFire className="shrink-0 text-rose-400" />
              Velocity leaderboard
            </Link>
          </li>
          <li>
            <Link
              href="/battle"
              className="block rounded-lg px-1 py-0.5 transition hover:bg-white/5 hover:text-amber-200"
            >
              Live battles & pools
            </Link>
          </li>
          <li>
            <Link
              href="/fyp"
              className="block rounded-lg px-1 py-0.5 transition hover:bg-white/5 hover:text-violet-200"
            >
              For You (AI feed)
            </Link>
          </li>
        </ul>
      </WidgetCard>

      <WidgetCard title="Your Earnings">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-200/85">
          <div className="flex min-w-0 items-center gap-1.5">
            <FaBolt className="shrink-0" />
            <span className="truncate">Balance</span>
          </div>
          <Link href="/wallet" className="shrink-0 text-[10px] font-semibold text-emerald-300 hover:underline">
            Wallet
          </Link>
        </div>
        <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-2">
          <div className="text-[10px] text-white/55">Coins</div>
          <div className="mt-0.5 text-lg font-extrabold leading-none text-white">{formatCount(wallet?.balance ?? 0)}</div>
          <div className="mt-1.5 text-[10px] text-white/55">Earnings</div>
          <div className="mt-0.5 text-sm font-bold leading-none text-emerald-200">{formatCount(wallet?.earning ?? 0)}</div>
        </div>
      </WidgetCard>

      <WidgetCard title="Sponsored" className="border border-dashed border-amber-500/30 bg-amber-950/15">
        <p className="flex items-start gap-2 text-[12px] leading-snug text-white/50">
          <FaAd className="mt-0.5 shrink-0 text-amber-200/80" />
          <span>
            {videos[0]?.title ?? "Creator spotlight"} — premium brand-safe placement.
          </span>
        </p>
        <Link
          href="/brand/dashboard"
          className="mt-2 inline-flex text-[12px] font-semibold text-amber-200 hover:underline"
        >
          Book campaign →
        </Link>
      </WidgetCard>

      <WidgetCard title="Leaderboard">
        <div className="space-y-1">
          {leaderboard.map((c) => (
            <Link
              key={c.id}
              href={`/profile/${c.handle}`}
              className="flex items-center justify-between gap-1 rounded-lg px-1 py-1 transition hover:bg-white/5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-500/20 text-[10px] font-bold text-violet-200">
                  {c.rank}
                </span>
                <span className="truncate text-[12px] font-semibold text-white/90">{c.displayName}</span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-amber-200">
                <FaCrown className="h-3 w-3" />
                {formatCount(c.followers)}
              </span>
            </Link>
          ))}
        </div>
        <Link href="/leaderboard/ai" className="mt-2 inline-flex text-[11px] font-semibold text-violet-300 hover:underline">
          Open full leaderboard →
        </Link>
      </WidgetCard>
    </div>
  )
}
