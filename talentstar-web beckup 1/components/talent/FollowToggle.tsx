"use client"

import { useEffect, useState } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { formatCount } from "@/lib/format"

export default function FollowToggle({
  creatorId,
  baseFollowers,
  showButton = true,
  /** YouTube-style copy on watch pages */
  variant = "follow",
}: {
  creatorId: string
  baseFollowers: number
  showButton?: boolean
  variant?: "follow" | "subscribe"
}) {
  const userId = useAnonUserId()
  const [following, setFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(baseFollowers)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/follow?creatorId=${encodeURIComponent(creatorId)}&userId=${encodeURIComponent(userId)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as { following: boolean; followerCount: number }
        if (cancelled) return
        setFollowing(Boolean(data.following))
        if (typeof data.followerCount === "number") setFollowerCount(data.followerCount)
      } catch {
        // ignore
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, creatorId])

  async function toggle() {
    if (!userId || loading) return
    const prevFollowing = following
    const prevCount = followerCount
    setFollowing(!following)
    setFollowerCount((c) => c + (following ? -1 : 1))
    setLoading(true)
    try {
      const action = following ? "unfollow" : "follow"
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorId, userId, action }),
      })
      if (!res.ok) {
        setFollowing(prevFollowing)
        setFollowerCount(prevCount)
        return
      }
      const data = (await res.json()) as {
        following: boolean
        followerCount: number
      }
      setFollowing(Boolean(data.following))
      if (typeof data.followerCount === "number") setFollowerCount(data.followerCount)
    } catch {
      setFollowing(prevFollowing)
      setFollowerCount(prevCount)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={showButton ? "flex items-center gap-2" : undefined}>
      <span className="rounded-full bg-white/5 px-3 py-2 font-semibold text-white ring-1 ring-white/10 text-xs">
        {formatCount(followerCount)} followers
      </span>
      {showButton && (
        <button
          onClick={() => void toggle()}
          disabled={!userId || loading}
          className={[
            "ts-glow-hover rounded-xl px-4 py-2 text-sm font-semibold transition ts-focus-ring",
            following
              ? "bg-white/5 text-white ring-1 ring-white/10 hover:bg-white/10 disabled:opacity-60"
              : "bg-[var(--ts-accent-2)] text-white hover:opacity-95 disabled:opacity-60",
          ].join(" ")}
          aria-label={
            variant === "subscribe"
              ? following
                ? "Unsubscribe"
                : "Subscribe"
              : following
                ? "Unfollow"
                : "Follow"
          }
        >
          {variant === "subscribe"
            ? following
              ? "Subscribed"
              : "Subscribe"
            : following
              ? "Following"
              : "Follow"}
        </button>
      )}
    </div>
  )
}

