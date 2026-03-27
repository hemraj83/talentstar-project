"use client"

import { useEffect, useState } from "react"
import { FaShare } from "react-icons/fa"
import useAnonUserId from "@/lib/useAnonUserId"

export default function ShareButton({
  videoId,
  initialShares,
}: {
  videoId: string
  initialShares: number
}) {
  const userId = useAnonUserId()
  const [shared, setShared] = useState(false)
  const [shares, setShares] = useState(initialShares)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!userId) return
    ;(async () => {
      try {
        const res = await fetch(
          `/api/share?videoId=${encodeURIComponent(videoId)}&userId=${encodeURIComponent(userId)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as { shared: boolean; shares: number }
        setShared(Boolean(data.shared))
        setShares(Number(data.shares) || initialShares)
      } catch {
        // ignore
      }
    })()
  }, [userId, videoId, initialShares])

  async function onShare() {
    if (!userId || loading) return
    setLoading(true)
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId, userId }),
      })
      if (!res.ok) return
      const data = (await res.json()) as { shared: boolean; shares: number }
      setShared(Boolean(data.shared))
      setShares(Number(data.shares) || shares)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={() => void onShare()}
      disabled={!userId || loading || shared}
      className={[
        "ts-glow-hover inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 ts-focus-ring disabled:opacity-60",
        shared ? "text-[var(--ts-primary)]" : "text-white/70",
      ].join(" ")}
      aria-label={shared ? "Shared" : "Share"}
    >
      <FaShare className="text-[11px]" />
      <span className="text-[11px] font-semibold tabular-nums">{shares.toLocaleString()}</span>
    </button>
  )
}

