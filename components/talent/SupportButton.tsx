"use client"

import { useState, useCallback } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"

const SUPPORT_COINS = 100

export default function SupportButton({
  videoId,
  creatorId,
  disabled: disabledProp,
}: {
  videoId: string
  creatorId: string
  disabled?: boolean
}) {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const [loading, setLoading] = useState(false)
  const [bumpKey, setBumpKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [showStarBurst, setShowStarBurst] = useState(false)
  const [insufficientAlert, setInsufficientAlert] = useState(false)

  const balance = wallet?.balance ?? null
  const canSupport =
    userId &&
    creatorId &&
    creatorId !== "upload" &&
    typeof balance === "number" &&
    balance >= SUPPORT_COINS

  const handleSupport = useCallback(async () => {
    if (!userId || !creatorId || loading || !wallet) return
    if (typeof balance !== "number" || balance < SUPPORT_COINS) {
      setInsufficientAlert(true)
      setTimeout(() => setInsufficientAlert(false), 2500)
      return
    }
    setLoading(true)
    setError(null)
    wallet.optimisticDeduct(SUPPORT_COINS)
    setShowStarBurst(true)
    setTimeout(() => setShowStarBurst(false), 450)
    try {
      const res = await fetch("/api/coin/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          toUserId: creatorId,
          videoId,
          type: "support",
        }),
      })
      const data = (await res.json()) as {
        success?: boolean
        newBalance?: number
        error?: string
        retryAfterSeconds?: number
      }
      if (!res.ok) {
        wallet.revertDeduct(SUPPORT_COINS)
        if (res.status === 402) setError("Not enough coins")
        else if (res.status === 429)
          setError(`Rate limited. Try again in ${data.retryAfterSeconds ?? 60}s.`)
        else setError(data.error ?? "Support failed")
        return
      }
      if (data.success) {
        setBumpKey((k) => k + 1)
        void wallet.refresh()
      } else {
        wallet.revertDeduct(SUPPORT_COINS)
      }
    } catch {
      wallet.revertDeduct(SUPPORT_COINS)
      setError("Support failed")
    } finally {
      setLoading(false)
    }
  }, [userId, creatorId, videoId, loading, wallet, balance])

  const disabled = disabledProp || !userId || loading || !wallet || !canSupport

  if (!wallet) return null

  return (
    <div className="inline-flex flex-col items-start gap-0.5">
      <button
        onClick={handleSupport}
        disabled={disabledProp || !userId || loading}
        className="ts-glow-hover inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 ts-focus-ring disabled:opacity-60 disabled:cursor-not-allowed"
        aria-label={`Support with ${SUPPORT_COINS} coins`}
        title={typeof balance === "number" && balance < SUPPORT_COINS ? "Not enough coins" : `Support creator (${SUPPORT_COINS} coins)`}
      >
        <style>{`
          @keyframes tsStarBurst {
            0% { transform: scale(0.9); opacity: 0.8; filter: drop-shadow(0 0 0 rgba(255,193,7,0)); }
            50% { transform: scale(1.4); opacity: 1; filter: drop-shadow(0 0 12px rgba(255,193,7,0.8)); }
            100% { transform: scale(1); opacity: 0.95; filter: drop-shadow(0 0 6px rgba(255,193,7,0.4)); }
          }
        `}</style>
        <span
          key={bumpKey}
          className="text-[var(--ts-accent)]"
          style={showStarBurst ? { animation: "tsStarBurst 400ms ease-out" } : undefined}
        >
          ⭐
        </span>
        <span className="text-xs font-semibold text-white/80">
          Support ({SUPPORT_COINS})
        </span>
      </button>
      {(error || insufficientAlert) && (
        <span className="text-[10px] text-amber-400/90">
          {insufficientAlert ? "Not enough coins" : error}
        </span>
      )}
    </div>
  )
}
