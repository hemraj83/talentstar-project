"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import useAnonUserId from "@/lib/useAnonUserId"
import type { Campaign } from "@/lib/campaignStore"

export default function CreatorCampaignsClient() {
  const userId = useAnonUserId()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [applications, setApplications] = useState<
    Array<{
      id: string
      campaignId: string
      status: string
      campaignTitle?: string
      campaignBrand?: string
      rewardPerCreator?: number
    }>
  >([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "open">("open")

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams()
    if (filter === "open") params.set("openOnly", "true")
    fetch(`/api/campaign/list?${params}`)
      .then((r) => r.json())
      .then((d: { campaigns?: Campaign[] }) => {
        if (!cancelled) setCampaigns(d.campaigns ?? [])
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filter])

  useEffect(() => {
    if (!userId) return
    fetch(`/api/campaign/my-applications?userId=${encodeURIComponent(userId)}`)
      .then((r) => r.json())
      .then((d: { applications?: typeof applications }) => {
        setApplications(d.applications ?? [])
      })
      .catch(() => {})
  }, [userId])

  const appliedIds = new Set(applications.map((a) => a.campaignId))

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <button
          onClick={() => setFilter("open")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            filter === "open"
              ? "bg-[var(--ts-accent)]/20 text-[var(--ts-accent)]"
              : "bg-white/5 text-white/70 hover:bg-white/10"
          }`}
        >
          Open
        </button>
        <button
          onClick={() => setFilter("all")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            filter === "all"
              ? "bg-[var(--ts-accent)]/20 text-[var(--ts-accent)]"
              : "bg-white/5 text-white/70 hover:bg-white/10"
          }`}
        >
          All
        </button>
      </div>

      {userId && applications.length > 0 && (
        <div className="ts-card rounded-2xl p-4">
          <h3 className="mb-3 font-semibold text-white">My Applications</h3>
          <div className="space-y-2">
            {applications.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2"
              >
                <div>
                  <Link
                    href={`/campaign/${a.campaignId}`}
                    className="font-medium text-white hover:underline"
                  >
                    {a.campaignTitle ?? a.campaignId}
                  </Link>
                  <div className="text-xs text-white/60">{a.campaignBrand}</div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    a.status === "approved"
                      ? "bg-emerald-500/20 text-emerald-400"
                      : a.status === "rejected"
                        ? "bg-red-500/20 text-red-400"
                        : "bg-amber-500/20 text-amber-400"
                  }`}
                >
                  {a.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-3 font-semibold text-white">Available Campaigns</h3>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-white/60">
            No campaigns found.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {campaigns.map((c) => (
              <Link
                key={c.id}
                href={`/campaign/${c.id}`}
                className="ts-card block rounded-2xl p-4 transition hover:bg-white/5"
              >
                <div className="text-xs text-white/60">{c.brandName}</div>
                <h4 className="mt-1 font-semibold text-white">{c.title}</h4>
                <div className="mt-2 flex items-center gap-2">
                  <span className="rounded bg-[var(--ts-accent)]/20 px-2 py-0.5 text-xs text-[var(--ts-accent)]">
                    {c.category}
                  </span>
                  <span className="text-xs text-white/60">
                    ⭐ {c.rewardPerCreator.toLocaleString()} · {c.filledSlots}/{c.totalSlots} slots
                  </span>
                </div>
                {appliedIds.has(c.id) && (
                  <span className="mt-2 inline-block text-xs text-amber-400">Applied</span>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
