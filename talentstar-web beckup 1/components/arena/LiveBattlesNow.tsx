"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import type { ArenaBattle } from "@/lib/battleTypes"

export default function LiveBattlesNow() {
  const [battles, setBattles] = useState<ArenaBattle[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch("/api/battles", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { battles?: ArenaBattle[] }
        if (!cancelled) setBattles(data.battles ?? [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    const id = setInterval(() => {
      void fetch("/api/battles", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { battles?: ArenaBattle[] }) => setBattles(d.battles ?? []))
        .catch(() => {})
    }, 18_000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  if (loading || battles.length === 0) return null

  return (
    <div className="space-y-3 rounded-2xl border border-orange-500/25 bg-gradient-to-r from-orange-950/40 to-rose-950/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-extrabold text-orange-100">🔥 Live Battles Now</div>
        <Link href="/battle" className="text-xs font-semibold text-orange-200 hover:underline">
          Battle Arena →
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {battles.slice(0, 8).map((b) => (
          <Link
            key={b.battleId}
            href={`/battle/${encodeURIComponent(b.battleId)}`}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs font-semibold text-white transition hover:border-orange-400/40"
          >
            {b.mode.toUpperCase()} · {b.category}
          </Link>
        ))}
      </div>
    </div>
  )
}
