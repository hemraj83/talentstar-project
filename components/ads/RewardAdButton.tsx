"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"

const REWARD_COINS = 300
const WATCH_DURATION_MS = 5000
const CLICK_DEBOUNCE_MS = 2000

export default function RewardAdButton() {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const walletSimApi = useWalletSimOptional()
  const walletSimRef = useRef(walletSimApi)
  walletSimRef.current = walletSimApi

  const [open, setOpen] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [watching, setWatching] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [rewarded, setRewarded] = useState(false)
  const lastClickRef = useRef(0)
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!userId) return
    fetch(`/api/ads/reward/status?userId=${encodeURIComponent(userId)}`)
      .then((r) => r.json())
      .then((d: { remaining?: number }) => setRemaining(d.remaining ?? 0))
      .catch(() => setRemaining(0))
  }, [userId])

  const refreshStatus = useCallback(() => {
    if (!userId) return
    fetch(`/api/ads/reward/status?userId=${encodeURIComponent(userId)}`)
      .then((r) => r.json())
      .then((d: { remaining?: number }) => setRemaining(d.remaining ?? 0))
      .catch(() => {})
  }, [userId])

  const handleOpen = useCallback(() => {
    const now = Date.now()
    if (now - lastClickRef.current < CLICK_DEBOUNCE_MS) return
    lastClickRef.current = now

    if (remaining === 0) {
      setError("Daily limit reached (5 ads per day)")
      return
    }
    setOpen(true)
    setError(null)
    setRewarded(false)
  }, [remaining])

  const handleStartWatch = useCallback(async () => {
    setWatching(true)
    setProgress(0)
    setError(null)

    const start = Date.now()
    progressIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - start
      const p = Math.min(100, (elapsed / WATCH_DURATION_MS) * 100)
      setProgress(p)
      if (p >= 100 && progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
        progressIntervalRef.current = null
      }
    }, 100)
  }, [])

  useEffect(() => {
    if (!watching || progress < 100) return

    const claimReward = async () => {
      setLoading(true)
      setError(null)
      try {
        const feedRes = await fetch("/api/ads/feed")
        const feedData = (await feedRes.json()) as { ad?: { id: string } }
        const adId = feedData.ad?.id ?? "ad_1"

        const res = await fetch("/api/ads/reward", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            adId,
          }),
        })
        const data = (await res.json()) as {
          success?: boolean
          error?: string
          balance?: number
          remaining?: number
        }

        if (res.ok && data.success) {
          setRewarded(true)
          if (userId) walletSimRef.current?.grantCoins(userId, REWARD_COINS)
          wallet?.refresh?.()
          refreshStatus()
          setTimeout(() => {
            setOpen(false)
            setWatching(false)
            setProgress(0)
          }, 1500)
        } else {
          setError(data.error ?? "Reward failed")
          setWatching(false)
          setProgress(0)
        }
      } catch {
        setError("Reward failed")
        setWatching(false)
        setProgress(0)
      } finally {
        setLoading(false)
      }
    }

    void claimReward()
  }, [watching, progress, userId, wallet, refreshStatus])

  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current)
    }
  }, [])

  if (!userId || !walletSimApi) return null

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={remaining === 0}
        className="inline-flex items-center gap-2 rounded-xl bg-amber-500/20 px-4 py-2.5 text-sm font-semibold text-amber-400 ring-1 ring-amber-500/30 transition hover:bg-amber-500/30 disabled:opacity-50 disabled:cursor-not-allowed ts-focus-ring"
      >
        Watch Ad & Earn ⭐{REWARD_COINS}
        {remaining != null && remaining < 5 && (
          <span className="text-xs text-amber-400/80">({remaining} left today)</span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4"
          onClick={() => !watching && setOpen(false)}
          aria-modal="true"
          role="dialog"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[var(--ts-bg)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">
                {rewarded ? "Coins earned!" : "Watch ad to earn coins"}
              </h3>
              <button
                onClick={() => !watching && setOpen(false)}
                className="rounded-lg p-2 text-white/70 hover:bg-white/10"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {rewarded ? (
              <div className="py-8 text-center">
                <div className="text-4xl font-bold text-[var(--ts-accent)]">
                  +{REWARD_COINS} ⭐
                </div>
                <p className="mt-2 text-sm text-white/70">Added to your wallet</p>
              </div>
            ) : !watching ? (
              <div className="space-y-4">
                <p className="text-sm text-white/70">
                  Watch a short ad to earn {REWARD_COINS} Star Coins. Max 5 per day.
                </p>
                {error && <p className="text-sm text-amber-400">{error}</p>}
                <button
                  type="button"
                  onClick={handleStartWatch}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-3 text-sm font-semibold text-black transition hover:opacity-95 ts-focus-ring"
                >
                  Start watching
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex aspect-video items-center justify-center rounded-xl bg-black/50">
                  <span className="text-4xl">📺</span>
                </div>
                <div className="space-y-2">
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-center text-xs text-white/60">
                    {progress >= 100 ? "Claiming reward…" : "Keep watching…"}
                  </p>
                </div>
                {error && <p className="text-sm text-amber-400">{error}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
