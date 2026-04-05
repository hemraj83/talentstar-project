"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import PageContainer from "@/components/layout/PageContainer"
import useAnonUserId from "@/lib/useAnonUserId"
import { refreshAuthSession, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

type ReferralEarnings = {
  earnings: number
  userType: string
  canEarn: boolean
  upgradeMessage: string | null
}

async function getReferralEarnings(): Promise<ReferralEarnings | null> {
  let res = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
  if (res.status === 401) {
    await refreshAuthSession()
    res = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
  }
  if (!res.ok) return null
  return (await res.json()) as ReferralEarnings
}

export default function ReferralPage() {
  const userId = useAnonUserId()
  const [data, setData] = useState<ReferralEarnings | null>(null)
  const [loading, setLoading] = useState(false)
  const [referredBy, setReferredBy] = useState("")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    try {
      const d = await getReferralEarnings()
      setData(d)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  const canEarn = Boolean(data?.canEarn)
  const earnings = typeof data?.earnings === "number" ? data.earnings : 0

  const submit = useCallback(async () => {
    if (!userId) return
    const ref = referredBy.trim()
    if (!ref) {
      setMsg("Enter a referrer user id.")
      return
    }
    setSaving(true)
    setMsg(null)
    try {
      let res = await fetch("/api/referral/register", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referredBy: ref }),
      })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/referral/register", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ referredBy: ref }),
        })
      }
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null
        setMsg(j?.error ?? "Referral registration failed.")
        return
      }
      setMsg("Referral linked successfully.")
      setReferredBy("")
      await load()
    } finally {
      setSaving(false)
    }
  }, [load, referredBy, userId])

  const subtitle = useMemo(() => {
    if (!userId) return "Sign in to use referrals."
    if (loading) return "Loading…"
    if (canEarn) return "Earn ⭐ Star Coins when creators you refer receive tips."
    return data?.upgradeMessage ?? "Upgrade to unlock referral income."
  }, [canEarn, data?.upgradeMessage, loading, userId])

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="ts-card rounded-2xl border border-white/10 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Referral & Earnings</div>
              <div className="mt-1 text-xs text-white/55">{subtitle}</div>
            </div>
            <div className="rounded-2xl border border-[#FFD700]/20 bg-[#FFD700]/10 px-4 py-3 text-right">
              <div className="text-[11px] font-semibold text-white/60">Referral earnings</div>
              <div className="mt-0.5 text-xl font-black text-[#FFD700]">⭐ {earnings.toLocaleString()}</div>
            </div>
          </div>
        </div>

        <div className="ts-card rounded-2xl border border-white/10 p-6">
          <div className="text-sm font-semibold text-white">Link a referrer</div>
          <div className="mt-1 text-xs text-white/55">
            Frontend UX for referral connection. Backend uses this to apply the 70/10/20 split on tips.
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={referredBy}
              onChange={(e) => setReferredBy(e.target.value)}
              placeholder="Referrer user id (uid)"
              className="w-full flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none"
              disabled={!userId || saving}
            />
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!userId || saving}
              className="rounded-xl bg-[#FFD700] px-4 py-2 text-sm font-black text-black disabled:opacity-60"
            >
              {saving ? "Linking…" : "Link"}
            </button>
          </div>
          {msg ? <div className="mt-3 text-xs font-semibold text-white/70">{msg}</div> : null}
        </div>

        <div className="ts-card rounded-2xl border border-white/10 p-6">
          <div className="text-sm font-semibold text-white">Tip split (Star Coins)</div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="text-xs font-semibold text-white/60">With referral</div>
              <div className="mt-2 text-sm font-semibold text-white/85">
                Creator <span className="text-[#FFD700]">70%</span> • Referrer{" "}
                <span className="text-[#FFD700]">10%</span> • Platform{" "}
                <span className="text-[#FFD700]">20%</span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="text-xs font-semibold text-white/60">Without referral</div>
              <div className="mt-2 text-sm font-semibold text-white/85">
                Creator <span className="text-[#FFD700]">75%</span> • Platform{" "}
                <span className="text-[#FFD700]">25%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  )
}

