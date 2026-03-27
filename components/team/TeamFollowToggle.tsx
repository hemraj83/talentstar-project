"use client"

import { useEffect, useState } from "react"
import { useClientUserId } from "@/lib/useClientUserId"
import { formatCount } from "@/lib/format"

export default function TeamFollowToggle({
  slug,
  initialFollowerCount,
}: {
  slug: string
  initialFollowerCount: number
}) {
  const { userId, ready } = useClientUserId()
  const [following, setFollowing] = useState(false)
  const [count, setCount] = useState(initialFollowerCount)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!ready || !userId) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/teams/${encodeURIComponent(slug)}/follow?userId=${encodeURIComponent(userId)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as { following: boolean; followerCount: number }
        if (cancelled) return
        setFollowing(Boolean(data.following))
        if (typeof data.followerCount === "number") setCount(data.followerCount)
      } catch {
        // ignore
      }
    })()
    return () => {
      cancelled = true
    }
  }, [ready, userId, slug])

  async function toggle() {
    if (!ready || !userId || loading) return
    const prevF = following
    const prevC = count
    setFollowing(!following)
    setCount((c) => c + (following ? -1 : 1))
    setLoading(true)
    try {
      const action = following ? "unfollow" : "follow"
      const res = await fetch(`/api/teams/${encodeURIComponent(slug)}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      })
      if (!res.ok) {
        setFollowing(prevF)
        setCount(prevC)
        return
      }
      const data = (await res.json()) as { following: boolean; followerCount: number }
      setFollowing(Boolean(data.following))
      if (typeof data.followerCount === "number") setCount(data.followerCount)
    } catch {
      setFollowing(prevF)
      setCount(prevC)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
        {formatCount(count)} team followers
      </span>
      <button
        type="button"
        disabled={!ready || !userId || loading}
        onClick={() => void toggle()}
        className={[
          "rounded-full px-5 py-2 text-sm font-semibold transition ts-focus-ring",
          following
            ? "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15"
            : "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-lg hover:opacity-95",
        ].join(" ")}
      >
        {!ready || !userId ? "…" : loading ? "…" : following ? "Following" : "Follow team"}
      </button>
    </div>
  )
}
