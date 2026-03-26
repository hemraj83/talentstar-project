"use client"

import { useEffect, useState } from "react"
import AdVideoCard from "./AdVideoCard"
import type { AdRecord } from "@/lib/ads"

export default function HomeFeedAdSlot({ category }: { category?: string }) {
  const [ad, setAd] = useState<AdRecord | null>(null)

  useEffect(() => {
    const params = new URLSearchParams()
    if (category) params.set("category", category)
    fetch(`/api/ads/feed?${params.toString()}`)
      .then((r) => r.json())
      .then((d: { ad?: AdRecord }) => setAd(d.ad ?? null))
      .catch(() => {})
  }, [category])

  if (!ad) return null

  return <AdVideoCard ad={ad} />
}
