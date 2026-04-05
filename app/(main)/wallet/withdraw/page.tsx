"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { COIN_ECONOMY, convertCoinsToRupee } from "@/lib/coinEconomy"
import { CREDENTIALS_INCLUDE, refreshAuthSession } from "@/lib/sessionClient"

type Payout = {
  id: string
  userId: string
  amount: number
  status: string
  createdAt: string
}

export default function WalletWithdrawPage() {
  const wallet = useWalletOptional()
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [minAmount, setMinAmount] = useState(10_000)
  const [amount, setAmount] = useState("")
  const [otp, setOtp] = useState("")
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const loadPayouts = useCallback(async () => {
    try {
      let res = await fetch("/api/payout", { credentials: CREDENTIALS_INCLUDE })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/payout", { credentials: CREDENTIALS_INCLUDE })
      }
      if (!res.ok) return
      const data = (await res.json()) as { payouts?: Payout[]; minAmount?: number }
      setPayouts(Array.isArray(data.payouts) ? data.payouts : [])
      if (typeof data.minAmount === "number") setMinAmount(data.minAmount)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void loadPayouts()
  }, [loadPayouts])

  const submit = async () => {
    const n = Math.floor(Number(amount) || 0)
    if (n < minAmount) {
      setErr(`Minimum withdrawal is ${minAmount.toLocaleString()} coins (from earning balance).`)
      return
    }
    setLoading(true)
    setErr(null)
    setMsg(null)
    try {
      let res = await fetch("/api/payout/request", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: n, otp: otp.trim() || undefined }),
      })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/payout/request", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: n, otp: otp.trim() || undefined }),
        })
      }
      const data = (await res.json()) as { error?: string; code?: string; payout?: unknown }
      if (!res.ok) {
        setErr(data.error ?? "Request failed")
        return
      }
      setMsg("Withdrawal request submitted.")
      setAmount("")
      setOtp("")
      void wallet?.refresh()
      void loadPayouts()
    } finally {
      setLoading(false)
    }
  }

  const earning = wallet?.balances?.earning ?? 0
  const coinAmount = Math.floor(Number(amount) || 0)
  const estimatedInr = useMemo(() => convertCoinsToRupee(coinAmount), [coinAmount])

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/70">
        <p>
          Earning balance available for withdrawal:{" "}
          <span className="font-semibold text-[var(--ts-accent)]">{earning.toLocaleString()} ⭐</span>
        </p>
        <p className="mt-2 text-xs text-white/45">
          Minimum request: {minAmount.toLocaleString()} coins. One pending request at a time. You must verify OTP
          (Wallet → Security) or enter a fresh OTP below.
        </p>
        <p className="mt-2 text-xs text-white/45">
          Withdraw rate: 1 coin = ₹{COIN_ECONOMY.INR_PER_COIN_WITHDRAW} (buy rate is ₹1 ={" "}
          {COIN_ECONOMY.COINS_PER_INR} coins — cash-out uses a lower rate so the platform can operate safely).
        </p>
      </div>

      <div className="ts-card space-y-4 rounded-2xl border border-white/10 p-6">
        <div>
          <label className="text-sm font-medium text-white/80">Amount (coins)</label>
          <input
            type="number"
            min={minAmount}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white focus:border-[var(--ts-accent)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--ts-accent)]/25"
            placeholder={String(minAmount)}
          />
          {coinAmount > 0 ? (
            <p className="mt-1 text-xs text-white/50">
              Estimated payout:{" "}
              <span className="font-medium text-white/75">
                ₹{estimatedInr.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>{" "}
              for {coinAmount.toLocaleString()} coins
            </p>
          ) : null}
        </div>
        <div>
          <label className="text-sm font-medium text-white/80">OTP (if not verified this session)</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white focus:border-[var(--ts-accent)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--ts-accent)]/25"
            placeholder="6-digit code"
          />
        </div>
        {err ? <p className="text-sm text-red-300">{err}</p> : null}
        {msg ? <p className="text-sm text-emerald-300">{msg}</p> : null}
        <button
          type="button"
          disabled={loading}
          onClick={() => void submit()}
          className="w-full rounded-xl bg-[var(--ts-accent)] py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
        >
          {loading ? "Submitting…" : "Request withdrawal"}
        </button>
      </div>

      <div className="ts-card rounded-2xl border border-white/10 p-6">
        <h2 className="text-lg font-bold text-white">Your payout requests</h2>
        <ul className="mt-4 space-y-2">
          {payouts.length === 0 ? (
            <li className="text-sm text-white/45">None yet.</li>
          ) : (
            payouts.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-sm"
              >
                <span className="text-white/80">{new Date(p.createdAt).toLocaleString()}</span>
                <span className="font-semibold text-white">{p.amount.toLocaleString()} ⭐</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs uppercase text-white/70">
                  {p.status}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  )
}
