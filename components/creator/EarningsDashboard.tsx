"use client"

import { useEffect, useMemo, useState } from "react"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"

export default function EarningsDashboard({ creatorId }: { creatorId: string }) {
  const walletSim = useWalletSimOptional()
  const [data, setData] = useState<{
    totalCoins: number
    todayCoins: number
    tips: number
    unlocks: number
    commentEarnings: number
    dmEarnings: number
    support: number
    brandDeals: number
  } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    if (walletSim) {
      // Frontend-only: use Star Coin wallets when present.
      const cd = walletSim.getCreatorDashboard(creatorId)
      if (!cancelled) {
        setData({
          totalCoins: cd.creatorEarnings,
          todayCoins: 0,
          tips: cd.tipsReceived,
          unlocks: 0,
          commentEarnings: 0,
          dmEarnings: 0,
          support: 0,
          brandDeals: 0,
        })
        setLoading(false)
      }
    } else {
      fetch(`/api/creator/earnings?userId=${encodeURIComponent(creatorId)}`)
        .then((r) => r.json())
        .then((d) => {
          if (!cancelled) setData(d)
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }
    return () => {
      cancelled = true
    }
  }, [creatorId, walletSim])

  const refresh = () => {
    setLoading(true)
    if (walletSim) {
      const cd = walletSim.getCreatorDashboard(creatorId)
      setData({
        totalCoins: cd.creatorEarnings,
        todayCoins: 0,
        tips: cd.tipsReceived,
        unlocks: 0,
        commentEarnings: 0,
        dmEarnings: 0,
        support: 0,
        brandDeals: 0,
      })
      setLoading(false)
      return
    }
    fetch(`/api/creator/earnings?userId=${encodeURIComponent(creatorId)}`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false))
  }

  if (loading && !data) {
    return (
      <div className="ts-card rounded-2xl p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 rounded bg-white/10" />
          <div className="h-24 rounded bg-white/5" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded bg-white/5" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  const d = useMemo(
    () =>
      data ?? {
        totalCoins: 0,
        todayCoins: 0,
        tips: 0,
        unlocks: 0,
        commentEarnings: 0,
        dmEarnings: 0,
        support: 0,
        brandDeals: 0,
      },
    [data],
  )

  return (
    <div className="ts-card rounded-2xl p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Earnings</h2>
        <button
          onClick={refresh}
          disabled={loading}
          className="rounded-lg px-3 py-1.5 text-sm font-medium text-white/70 hover:bg-white/10 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
          <div className="text-xs font-semibold text-white/60">Total Earnings</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ts-accent)]">
            ⭐ {d.totalCoins.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
          <div className="text-xs font-semibold text-white/60">Today</div>
          <div className="mt-1 text-2xl font-bold text-white">
            ⭐ {d.todayCoins.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-white/60">Breakdown</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Row label="Tips" value={d.tips} />
          <Row label="Support" value={d.support} />
          <Row label="Unlocks" value={d.unlocks} />
          <Row label="Comment Unlock" value={d.commentEarnings} />
          <Row label="DM Unlock" value={d.dmEarnings} />
          <Row label="Brand Deals" value={d.brandDeals} />
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
      <span className="text-sm text-white/80">{label}</span>
      <span className="font-semibold tabular-nums text-white">
        ⭐ {value.toLocaleString()}
      </span>
    </div>
  )
}
