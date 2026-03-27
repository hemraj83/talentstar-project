"use client"

import { useEffect, useState } from "react"

export type FanBadgeTier = "none" | "bronze" | "silver" | "gold" | "vip"

const BADGE_CONFIG: Record<Exclude<FanBadgeTier, "none">, { label: string; emoji: string; className: string }> = {
  bronze: { label: "Bronze", emoji: "🥉", className: "text-amber-600" },
  silver: { label: "Silver", emoji: "🥈", className: "text-zinc-300" },
  gold: { label: "Gold", emoji: "🥇", className: "text-amber-400" },
  vip: { label: "VIP", emoji: "👑", className: "text-amber-300" },
}

export default function FanBadge({
  userId,
  creatorId,
  size = "sm",
}: {
  userId: string
  creatorId: string
  size?: "sm" | "md"
}) {
  const [tier, setTier] = useState<FanBadgeTier | null>(null)

  useEffect(() => {
    if (!userId || !creatorId) return
    fetch(`/api/tip/badge?userId=${encodeURIComponent(userId)}&creatorId=${encodeURIComponent(creatorId)}`)
      .then((r) => r.json())
      .then((d: { tier?: FanBadgeTier }) => setTier(d.tier ?? "none"))
      .catch(() => setTier("none"))
  }, [userId, creatorId])

  if (!tier || tier === "none") return null

  const config = BADGE_CONFIG[tier]
  const sizeClass = size === "sm" ? "text-[10px]" : "text-xs"

  return (
    <span
      title={`${config.label} Supporter`}
      className={`inline-flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5 font-semibold ${config.className} ${sizeClass}`}
    >
      {config.emoji} {config.label}
    </span>
  )
}
