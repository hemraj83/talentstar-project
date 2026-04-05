"use client"

import { useCallback, useEffect, useState } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { safePlayMediaVoid } from "@/lib/uxSafe"

const FREE_PREVIEW_SEC = 10

type Props = {
  videoId: string
  unlockPrice: number
  isLocked: boolean
  currentTime: number
  onPause: () => void
  onPlay: () => void
  playing: boolean
  videoRef: React.RefObject<HTMLVideoElement | null>
  onUnlocked?: () => void
}

export default function LockedVideoOverlay({
  videoId,
  unlockPrice,
  isLocked,
  currentTime,
  onPause,
  onPlay,
  playing,
  videoRef,
  onUnlocked,
}: Props) {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const [unlocked, setUnlocked] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pastFreePreview = currentTime >= FREE_PREVIEW_SEC
  const shouldLock = isLocked && !unlocked && pastFreePreview

  useEffect(() => {
    if (!userId || !isLocked) return
    let cancelled = false
    fetch(`/api/content/unlock?userId=${encodeURIComponent(userId)}&videoId=${encodeURIComponent(videoId)}`)
      .then((r) => r.json())
      .then((data: { unlocked?: boolean }) => {
        if (!cancelled && data.unlocked) {
          setUnlocked(true)
          onUnlocked?.()
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId, videoId, isLocked])

  useEffect(() => {
    if (shouldLock && playing) {
      videoRef.current?.pause()
      onPause()
    }
  }, [shouldLock, playing, videoRef, onPause])

  const handleUnlock = useCallback(async () => {
    if (!userId || !wallet || loading) return
    if (typeof wallet.balance === "number" && wallet.balance < unlockPrice) {
      setError("Not enough coins")
      return
    }
    setLoading(true)
    setError(null)
    wallet.optimisticDeduct(unlockPrice)
    try {
      const res = await fetch("/api/content/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, videoId }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!res.ok) {
        wallet.revertDeduct(unlockPrice)
        setError(data.error ?? "Unlock failed")
        return
      }
      if (data.success) {
        setUnlocked(true)
        onUnlocked?.()
        void wallet.refresh()
        onPlay()
        safePlayMediaVoid(videoRef.current, { context: "unlock", mutedFallback: true })
      } else {
        wallet.revertDeduct(unlockPrice)
      }
    } catch {
      wallet.revertDeduct(unlockPrice)
      setError("Unlock failed")
    } finally {
      setLoading(false)
    }
  }, [userId, wallet, videoId, unlockPrice, loading, onPlay, onUnlocked, videoRef])

  if (!isLocked || !unlockPrice || unlockPrice <= 0) return null
  if (!shouldLock) return null

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md">
      <div className="mx-4 max-w-sm rounded-2xl border border-white/10 bg-black/80 p-6 text-center shadow-2xl">
        <p className="mb-2 text-sm text-white/90">
          First {FREE_PREVIEW_SEC} seconds free. Unlock full video to continue.
        </p>
        <button
          onClick={handleUnlock}
          disabled={loading || (typeof wallet?.balance === "number" && wallet.balance < unlockPrice)}
          className="ts-glow-hover inline-flex items-center gap-2 rounded-xl bg-[var(--ts-accent)] px-6 py-3 text-base font-semibold text-white transition hover:opacity-90 disabled:opacity-60 ts-focus-ring"
        >
          <span>⭐</span>
          Unlock full video — {unlockPrice.toLocaleString()} coins
        </button>
        {error && (
          <p className="mt-3 text-sm text-amber-400">{error}</p>
        )}
        {typeof wallet?.balance === "number" && wallet.balance < unlockPrice && (
          <p className="mt-2 text-xs text-white/60">
            Balance: {wallet.balance.toLocaleString()} coins
          </p>
        )}
      </div>
    </div>
  )
}
