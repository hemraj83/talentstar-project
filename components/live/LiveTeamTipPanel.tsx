"use client"

import { useState } from "react"
import { useClientUserId } from "@/lib/useClientUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { formatCount } from "@/lib/format"

const PRESETS = [50, 100, 250, 500, 1000]

export default function LiveTeamTipPanel({
  liveId,
  homeLabel,
  awayLabel,
  onTipped,
}: {
  liveId: string
  homeLabel: string
  awayLabel: string
  onTipped?: () => void
}) {
  const { userId, ready } = useClientUserId()
  const wallet = useWalletOptional()
  const [side, setSide] = useState<"home" | "away">("home")
  const [amount, setAmount] = useState(100)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function send() {
    if (!ready || !userId || busy) return
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch(`/api/live/${encodeURIComponent(liveId)}/team-tip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, side, amount }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; newBalance?: number }
      if (!res.ok) {
        setMsg(data.error ?? "Could not send tip")
        return
      }
      setMsg(`Sent ${formatCount(amount)} ⭐ to ${side === "home" ? homeLabel : awayLabel}`)
      await wallet?.refresh?.()
      onTipped?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-950/40 to-black/40 p-4">
      <div className="text-sm font-bold text-amber-100">Support a team</div>
      <p className="mt-1 text-xs text-white/50">
        Tips use Star Coins (min 50). Revenue follows the same split as live gifts; totals update the live
        scoreboard.
      </p>
      {!ready ? (
        <p className="mt-2 text-xs text-white/45">Loading your session…</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSide("home")}
              className={[
                "rounded-xl px-4 py-2 text-sm font-semibold transition",
                side === "home"
                  ? "bg-cyan-600 text-white"
                  : "bg-white/10 text-white/80 hover:bg-white/15",
              ].join(" ")}
            >
              {homeLabel}
            </button>
            <button
              type="button"
              onClick={() => setSide("away")}
              className={[
                "rounded-xl px-4 py-2 text-sm font-semibold transition",
                side === "away"
                  ? "bg-violet-600 text-white"
                  : "bg-white/10 text-white/80 hover:bg-white/15",
              ].join(" ")}
            >
              {awayLabel}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setAmount(n)}
                className={[
                  "rounded-lg px-3 py-1.5 text-xs font-semibold",
                  amount === n ? "bg-white/20 text-white" : "bg-white/5 text-white/70 hover:bg-white/10",
                ].join(" ")}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-white/55">
              Amount
              <input
                type="number"
                min={50}
                step={10}
                value={amount}
                onChange={(e) => setAmount(Math.max(50, Number(e.target.value) || 0))}
                className="ml-2 w-24 rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-sm text-white"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void send()}
              className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2 text-sm font-bold text-white shadow-lg disabled:opacity-40"
            >
              {busy ? "Sending…" : `Tip ${side === "home" ? "home" : "away"}`}
            </button>
          </div>
          {wallet?.balance != null ? (
            <p className="mt-2 text-xs text-white/45">Your balance: ⭐{formatCount(wallet.balance)}</p>
          ) : null}
          {msg ? <p className="mt-2 text-xs text-emerald-300">{msg}</p> : null}
        </>
      )}
    </div>
  )
}
