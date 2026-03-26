"use client"

import { useCallback, useEffect, useState } from "react"
import { CREDENTIALS_INCLUDE, refreshAuthSession } from "@/lib/sessionClient"

export default function WalletSecurityPage() {
  const [otp, setOtp] = useState("")
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [active, setActive] = useState(false)
  const [expiresAt, setExpiresAt] = useState<number | null>(null)

  const loadStatus = useCallback(async () => {
    try {
      let res = await fetch("/api/wallet/security/status", { credentials: CREDENTIALS_INCLUDE })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/wallet/security/status", { credentials: CREDENTIALS_INCLUDE })
      }
      if (!res.ok) return
      const data = (await res.json()) as { active?: boolean; verifiedUntil?: number | null }
      setActive(Boolean(data.active))
      setExpiresAt(typeof data.verifiedUntil === "number" ? data.verifiedUntil : null)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const sendOtp = async () => {
    setLoading(true)
    setErr(null)
    setMsg(null)
    try {
      let res = await fetch("/api/wallet/otp/send", { method: "POST", credentials: CREDENTIALS_INCLUDE })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/wallet/otp/send", { method: "POST", credentials: CREDENTIALS_INCLUDE })
      }
      const devOtp = res.headers.get("X-Dev-Wallet-Otp")
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        setErr(data.error ?? "Failed to send OTP")
        return
      }
      setMsg(
        devOtp
          ? `Dev OTP: ${devOtp} (also in response header X-Dev-Wallet-Otp)`
          : "OTP sent. Enter it below to activate a 30-minute session.",
      )
    } finally {
      setLoading(false)
    }
  }

  const verifyOtp = async () => {
    setLoading(true)
    setErr(null)
    setMsg(null)
    try {
      let res = await fetch("/api/wallet/otp/verify", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
      })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/wallet/otp/verify", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ otp }),
        })
      }
      const data = (await res.json()) as { error?: string; verifiedUntil?: number }
      if (!res.ok) {
        setErr(data.error ?? "Invalid OTP")
        return
      }
      setMsg("Wallet session unlocked. You can withdraw for ~30 minutes.")
      setOtp("")
      setExpiresAt(typeof data.verifiedUntil === "number" ? data.verifiedUntil : null)
      setActive(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-white/60">
        Protect withdrawals with a one-time code. Session lasts 30 minutes after verification.
      </p>
      <div className="ts-card rounded-2xl border border-white/10 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Session status</div>
            <div className="mt-1 text-xs text-white/50">
              {active && expiresAt
                ? `Active until ${new Date(expiresAt).toLocaleString()}`
                : "Not verified — required before withdrawal."}
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void sendOtp()}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50 ts-focus-ring"
          >
            Send OTP
          </button>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="min-w-[160px] flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white focus:border-[var(--ts-accent)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--ts-accent)]/25"
            placeholder="6-digit OTP"
          />
          <button
            type="button"
            disabled={loading || otp.length !== 6}
            onClick={() => void verifyOtp()}
            className="rounded-xl bg-[var(--ts-accent)] px-6 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
          >
            Verify
          </button>
        </div>
        {err ? <p className="mt-3 text-sm text-red-300">{err}</p> : null}
        {msg ? <p className="mt-3 text-sm text-emerald-200/90">{msg}</p> : null}
      </div>
    </div>
  )
}
