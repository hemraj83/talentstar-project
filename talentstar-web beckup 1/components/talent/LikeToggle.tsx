"use client"

import { useEffect, useState } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import type { TalentCategory } from "@/lib/types"

export default function LikeToggle({
  videoId,
  initialLikes,
  category,
}: {
  videoId: string
  initialLikes: number
  category: TalentCategory
}) {
  const userId = useAnonUserId()
  const [liked, setLiked] = useState(false)
  const [likes, setLikes] = useState(initialLikes)
  const [loading, setLoading] = useState(false)
  const [bumpKey, setBumpKey] = useState(0)

  useEffect(() => {
    if (!userId) return
    ;(async () => {
      try {
        const res = await fetch(
          `/api/like?videoId=${encodeURIComponent(videoId)}&userId=${encodeURIComponent(userId)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as { liked: boolean; likes: number }
        setLiked(Boolean(data.liked))
        setLikes(Number(data.likes) || 0)
      } catch {
        // ignore
      }
    })()
  }, [userId, videoId])

  async function toggle() {
    if (!userId || loading) return
    setLoading(true)
    try {
      const action = liked ? "unlike" : "like"
      const res = await fetch("/api/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId, userId, action, category }),
      })
      const data = (await res.json()) as { liked: boolean; likes: number }
      setLiked(Boolean(data.liked))
      setLikes(Number(data.likes) || 0)
      setBumpKey((k) => k + 1)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={!userId || loading}
      className="ts-glow-hover inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 ts-focus-ring disabled:opacity-60"
      aria-label={liked ? "Unlike" : "Like"}
    >
      <style>{`
        @keyframes tsLikeBurst {
          0% { transform: scale(0.95); opacity: 0.6; filter: drop-shadow(0 0 0 rgba(236,72,153,0)); }
          40% { transform: scale(1.35); opacity: 1; filter: drop-shadow(0 0 14px rgba(236,72,153,0.55)); }
          100% { transform: scale(1); opacity: 0.95; filter: drop-shadow(0 0 6px rgba(236,72,153,0.25)); }
        }
      `}</style>
      <span
        key={bumpKey}
        className={liked ? "ts-text-gradient" : "text-white/70"}
        style={{ animation: "tsLikeBurst 320ms ease-out" }}
      >
        ❤
      </span>
      <span className="text-xs font-semibold tabular-nums text-white/80">{likes.toLocaleString()}</span>
    </button>
  )
}

