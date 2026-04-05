"use client"

import { useCallback, useState } from "react"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"
import useAnonUserId from "@/lib/useAnonUserId"
import { PURCHASE_PACKAGES } from "@/lib/coinPackages"
import { CREDENTIALS_INCLUDE, refreshAuthSession } from "@/lib/sessionClient"

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
  }
}

function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement("script")
    s.src = "https://checkout.razorpay.com/v1/checkout.js"
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error("razorpay_script"))
    document.body.appendChild(s)
  })
}

export default function WalletDepositPage() {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const walletSim = useWalletSimOptional()
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const instantPurchase = async (packageId: string) => {
    setBusy(packageId)
    setErr(null)
    setNote(null)
    try {
      let res = await fetch("/api/coin/purchase", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId, idempotencyKey: `wallet_${Date.now()}_${packageId}` }),
      })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/coin/purchase", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ packageId, idempotencyKey: `wallet_${Date.now()}_${packageId}` }),
        })
      }
      const data = (await res.json()) as { error?: string; coins?: number }
      if (!res.ok) {
        setErr(data.error ?? "Purchase failed")
        return
      }
      setNote(`Added ${data.coins?.toLocaleString() ?? ""} coins (demo instant credit).`)
      const added = Math.floor(Number(data.coins) || 0)
      if (userId && added > 0) walletSim?.grantCoins(userId, added)
      void wallet?.refresh()
    } finally {
      setBusy(null)
    }
  }

  const razorpayPay = useCallback(
    async (packageId: string) => {
      setBusy(`rz_${packageId}`)
      setErr(null)
      setNote(null)
      try {
        let res = await fetch("/api/payments/razorpay/order", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ packageId }),
        })
        if (res.status === 401) {
          await refreshAuthSession()
          res = await fetch("/api/payments/razorpay/order", {
            method: "POST",
            credentials: CREDENTIALS_INCLUDE,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ packageId }),
          })
        }
        const data = (await res.json()) as {
          error?: string
          code?: string
          orderId?: string
          keyId?: string
          amount?: number
          currency?: string
          coins?: number
        }
        if (!res.ok) {
          setErr(
            data.code === "RAZORPAY_NOT_CONFIGURED"
              ? "Razorpay is not configured. Set NEXT_PUBLIC_RAZORPAY_KEY_ID, RAZORPAY_KEY_ID, and RAZORPAY_KEY_SECRET. Use instant purchase below for testing."
              : data.error ?? "Could not start payment",
          )
          return
        }
        if (!data.orderId || !data.keyId) {
          setErr("Invalid order response")
          return
        }
        await loadRazorpayScript()
        const Rp = window.Razorpay
        if (!Rp) {
          setErr("Razorpay failed to load")
          return
        }
        const options = {
          key: data.keyId,
          order_id: data.orderId,
          amount: data.amount,
          currency: data.currency ?? "INR",
          name: "TalentStar",
          description: `Coin pack (${data.coins?.toLocaleString() ?? ""} ⭐)`,
          handler: async (response: {
            razorpay_payment_id: string
            razorpay_order_id: string
            razorpay_signature: string
          }) => {
            let v = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              credentials: CREDENTIALS_INCLUDE,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            })
            if (v.status === 401) {
              await refreshAuthSession()
              v = await fetch("/api/payments/razorpay/verify", {
                method: "POST",
                credentials: CREDENTIALS_INCLUDE,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(response),
              })
            }
            const vr = (await v.json()) as { error?: string; coins?: number }
            if (!v.ok) {
              setErr(vr.error ?? "Verification failed")
              return
            }
            setNote(`Payment successful. +${vr.coins?.toLocaleString() ?? ""} ⭐`)
            const added = Math.floor(Number(vr.coins) || 0)
            if (userId && added > 0) walletSim?.grantCoins(userId, added)
            void wallet?.refresh()
          },
          theme: { color: "#e11d48" },
        }
        const inst = new Rp(options)
        inst.open()
      } catch {
        setErr("Payment could not start")
      } finally {
        setBusy(null)
      }
    },
    [wallet, walletSim, userId],
  )

  return (
    <div className="space-y-6">
      <p className="text-sm text-white/60">
        Add Star Coins via <strong className="text-white/90">Razorpay</strong> (INR) or use instant demo credit for
        testing.
      </p>
      {err ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">{err}</div>
      ) : null}
      {note ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
          {note}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {PURCHASE_PACKAGES.map((pkg) => (
          <div
            key={pkg.id}
            className="ts-card flex flex-col rounded-2xl border border-white/10 p-5"
          >
            <div className="text-lg font-bold text-white">{pkg.coins.toLocaleString()} ⭐</div>
            <div className="mt-1 text-sm text-white/50">
              ₹{pkg.rupees.toLocaleString("en-IN")} · ${pkg.priceUsd} USD ref
              {pkg.bonusCoins > 0 ? ` · +${pkg.bonusCoins.toLocaleString("en-IN")} bonus coins` : ""}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void razorpayPay(pkg.id)}
                className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
              >
                {busy === `rz_${pkg.id}` ? "…" : "Pay with Razorpay"}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void instantPurchase(pkg.id)}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/5 disabled:opacity-50 ts-focus-ring"
              >
                {busy === pkg.id ? "…" : "Instant (demo)"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
