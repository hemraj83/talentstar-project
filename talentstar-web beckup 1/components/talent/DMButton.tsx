"use client"

import { useState, useCallback, useEffect } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"

const DM_UNLOCK_COINS = 500

export default function DMButton({
  toUserId,
  creatorHandle,
  disabled: disabledProp,
}: {
  toUserId: string
  creatorHandle?: string
  disabled?: boolean
}) {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const [requested, setRequested] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const balance = wallet?.balance ?? null
  const canUnlock = typeof balance === "number" && balance >= DM_UNLOCK_COINS

  useEffect(() => {
    if (!userId || !toUserId) return
    let cancelled = false
    fetch(
      `/api/dm/status?fromUserId=${encodeURIComponent(userId)}&toUserId=${encodeURIComponent(toUserId)}`,
    )
      .then((r) => r.json())
      .then((data: { requested?: boolean; unlocked?: boolean }) => {
        if (!cancelled) {
          setRequested(Boolean(data.requested))
          setUnlocked(Boolean(data.unlocked))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId, toUserId])

  const handleRequest = useCallback(async () => {
    if (!userId || !toUserId || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/dm/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromUserId: userId, toUserId }),
      })
      const data = (await res.json()) as { success?: boolean; requested?: boolean; error?: string }
      if (res.ok && data.success) {
        setRequested(true)
      } else {
        setError(data.error ?? "Request failed")
      }
    } catch {
      setError("Request failed")
    } finally {
      setLoading(false)
    }
  }, [userId, toUserId, loading])

  const handleUnlock = useCallback(async () => {
    if (!userId || !wallet || loading) return
    if (typeof balance !== "number" || balance < DM_UNLOCK_COINS) {
      setError("Not enough coins")
      return
    }
    setLoading(true)
    setError(null)
    wallet.optimisticDeduct(DM_UNLOCK_COINS)
    try {
      const res = await fetch("/api/dm/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromUserId: userId, toUserId }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!res.ok) {
        wallet.revertDeduct(DM_UNLOCK_COINS)
        setError(data.error ?? "Unlock failed")
        return
      }
      if (data.success) {
        setUnlocked(true)
        void wallet.refresh()
        setShowChat(true)
      } else {
        wallet.revertDeduct(DM_UNLOCK_COINS)
      }
    } catch {
      wallet.revertDeduct(DM_UNLOCK_COINS)
      setError("Unlock failed")
    } finally {
      setLoading(false)
    }
  }, [userId, wallet, toUserId, balance, loading])

  const handleClick = useCallback(() => {
    if (unlocked) {
      setShowChat(true)
      return
    }
    if (!requested) {
      void handleRequest()
      return
    }
    void handleUnlock()
  }, [unlocked, requested, handleRequest, handleUnlock])

  if (!wallet || !userId) return null

  return (
    <>
      <div className="inline-flex flex-col items-start gap-0.5">
        <button
          onClick={handleClick}
          disabled={disabledProp || loading}
          className="ts-glow-hover inline-flex items-center gap-2 rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-60 ts-focus-ring"
          aria-label={unlocked ? "Open chat" : requested ? "Unlock chat" : "Send message request"}
        >
          <span>✉</span>
          {unlocked ? "Message" : requested ? `Unlock chat ⭐ ${DM_UNLOCK_COINS}` : "Message"}
        </button>
        {error && (
          <span className="text-[10px] text-amber-400">{error}</span>
        )}
      </div>

      {showChat && unlocked && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-end bg-black/50 sm:items-center sm:justify-center"
          onClick={() => setShowChat(false)}
          aria-modal="true"
          role="dialog"
        >
          <div
            className="h-[60vh] w-full max-w-md rounded-t-2xl border border-white/10 bg-[var(--ts-bg)] p-4 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-white">Chat with @{creatorHandle ?? "creator"}</h3>
              <button
                onClick={() => setShowChat(false)}
                className="rounded-lg p-2 text-white/70 hover:bg-white/10"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 p-8 text-center text-sm text-white/70">
              <span className="text-3xl">💬</span>
              <p>Chat coming soon. You&apos;ve unlocked direct messaging!</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
