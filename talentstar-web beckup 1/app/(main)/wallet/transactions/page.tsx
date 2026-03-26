"use client"

import { useCallback, useEffect, useState } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE, refreshAuthSession } from "@/lib/sessionClient"

type Tx = {
  id: string
  fromUserId: string
  toUserId: string
  amount: number
  type: string
  createdAt: string
}

function formatType(t: string) {
  const map: Record<string, string> = {
    support: "Support",
    tip: "Tip",
    gift: "Gift",
    unlock: "Unlock",
    purchase: "Purchase",
    comment_unlock: "Comment",
    dm_unlock: "DM",
    referral_bonus: "Referral",
    brand_deal: "Brand",
    reward_ad: "Ad reward",
    platform_fee: "Platform fee",
    plan_purchase: "Plan",
  }
  return map[t] ?? t
}

export default function WalletTransactionsPage() {
  const userId = useAnonUserId()
  const [items, setItems] = useState<Tx[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      let res = await fetch("/api/transactions?limit=100", { credentials: CREDENTIALS_INCLUDE })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/transactions?limit=100", { credentials: CREDENTIALS_INCLUDE })
      }
      if (!res.ok) {
        setError(res.status === 401 ? "Sign in to view transactions." : "Could not load history.")
        setItems([])
        return
      }
      const data = (await res.json()) as { transactions?: Tx[] }
      setItems(Array.isArray(data.transactions) ? data.transactions : [])
    } catch {
      setError("Network error")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="space-y-4">
      <p className="text-sm text-white/60">
        All Star Coin movements for your account (tips, purchases, payouts, etc.).
      </p>
      {error ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          {error}
        </div>
      ) : null}
      <div className="ts-card overflow-hidden rounded-2xl border border-white/10">
        {loading ? (
          <div className="p-8 text-center text-white/50">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-white/45">No transactions yet.</div>
        ) : (
          <ul className="divide-y divide-white/5">
            {items.map((t) => {
              const incoming = userId && t.toUserId === userId && t.fromUserId !== userId
              const signed = incoming ? t.amount : -t.amount
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-white/45">
                      {formatType(t.type)}
                    </div>
                    <div className="text-[11px] text-white/40">
                      {new Date(t.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div
                    className={`font-semibold tabular-nums ${
                      signed >= 0 ? "text-emerald-300" : "text-rose-300/90"
                    }`}
                  >
                    {signed >= 0 ? "+" : ""}
                    {signed.toLocaleString()} ⭐
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
