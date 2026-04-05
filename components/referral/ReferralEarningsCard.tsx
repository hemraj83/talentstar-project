"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { FaLock } from "react-icons/fa"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { refreshAuthSession, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { createClientId } from "@/lib/clientId"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"

type ReferralData = {
  earnings: number
  userType: string
  canEarn: boolean
  upgradeMessage: string | null
}

async function fetchReferralEarnings(): Promise<ReferralData | null> {
  let res = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
  if (res.status === 401) {
    await refreshAuthSession()
    res = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
  }
  if (!res.ok) return null
  return (await res.json()) as ReferralData
}

export default function ReferralEarningsCard({ userId }: { userId: string | null }) {
  const wallet = useWalletOptional()
  const walletSim = useWalletSimOptional()
  const [data, setData] = useState<ReferralData | null>(null)
  const [upgrading, setUpgrading] = useState(false)

  const load = useCallback(async () => {
    if (!userId) return
    if (walletSim) {
      const d = walletSim.getReferralDashboard(userId)
      setData({
        earnings: d.referralEarnings,
        userType: "sim",
        canEarn: true,
        upgradeMessage: null,
      })
      return
    }
    const d = await fetchReferralEarnings()
    setData(d)
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  const handleUpgrade = async (plan: "pro" | "elite") => {
    if (!userId) return
    setUpgrading(true)
    try {
      const idempotencyKey = createClientId("up")
      let res = await fetch("/api/upgrade", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, idempotencyKey }),
      })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/upgrade", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan, idempotencyKey }),
        })
      }
      if (res.ok) {
        void wallet?.refresh()
        const d = await fetchReferralEarnings()
        setData(d)
      }
    } finally {
      setUpgrading(false)
    }
  }

  if (!userId) return null

  const canEarn = data?.canEarn ?? true
  const earnings = useMemo(() => (typeof data?.earnings === "number" ? data.earnings : 0), [data?.earnings])

  return (
    <div className="ts-card rounded-2xl border border-white/10 p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">Referral earnings</span>
          {data && !canEarn && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-medium text-amber-400"
              title="Upgrade to earn"
            >
              <FaLock className="text-[10px]" />
              Locked
            </span>
          )}
        </div>
        <span className="text-lg font-bold text-[var(--ts-accent)]">
          ⭐{earnings.toLocaleString()}
        </span>
      </div>

      {data && !canEarn && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-white/70">{data.upgradeMessage}</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void handleUpgrade("pro")}
              disabled={upgrading}
              className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
            >
              {upgrading ? "Upgrading…" : "Upgrade to Pro"}
            </button>
            <button
              onClick={() => void handleUpgrade("elite")}
              disabled={upgrading}
              className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-400 transition hover:bg-amber-500/20 disabled:opacity-50 ts-focus-ring"
            >
              Upgrade to Elite
            </button>
          </div>
        </div>
      )}

      {canEarn && (
        <p className="mt-2 text-xs text-white/50">
          Earn 10% when people you refer tip creators. Pro & Elite only.
        </p>
      )}
    </div>
  )
}
