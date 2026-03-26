"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import type { Campaign } from "@/lib/campaignStore"

export default function CampaignDetailClient({ campaign }: { campaign: Campaign }) {
  const userId = useAnonUserId()
  const [applying, setApplying] = useState(false)
  const [message, setMessage] = useState("")
  const [applied, setApplied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [applicationStatus, setApplicationStatus] = useState<"pending" | "approved" | "rejected" | null>(null)
  const [showSubmit, setShowSubmit] = useState(false)
  const [submitVideoId, setSubmitVideoId] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!userId) return
    fetch(`/api/campaign/my-applications?userId=${encodeURIComponent(userId)}`, {
      credentials: CREDENTIALS_INCLUDE,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { applications?: { campaignId: string; status: string }[] } | null) => {
        if (!d) return
        const app = (d.applications ?? []).find((a) => a.campaignId === campaign.id)
        setApplied(!!app)
        setApplicationStatus(
          (app?.status as "pending" | "approved" | "rejected" | undefined) ?? null,
        )
      })
      .catch(() => {})
  }, [userId, campaign.id])

  const slotsLeft = campaign.totalSlots - campaign.filledSlots
  const canApply = campaign.status === "open" && slotsLeft > 0 && userId && userId !== "upload" && !applied
  const canSubmit = applicationStatus === "approved"

  const handleSubmit = async () => {
    if (!userId || !submitVideoId.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch("/api/campaign/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          campaignId: campaign.id,
          videoId: submitVideoId.trim(),
        }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (res.ok && data.success) {
        setShowSubmit(false)
        setSubmitVideoId("")
      } else {
        setError(data.error ?? "Submit failed")
      }
    } catch {
      setError("Submit failed")
    } finally {
      setSubmitting(false)
    }
  }

  const handleApply = async () => {
    if (!userId || applying) return
    setApplying(true)
    setError(null)
    try {
      const res = await fetch("/api/campaign/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          campaignId: campaign.id,
          message,
        }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (res.ok && data.success) {
        setApplied(true)
      } else {
        setError(data.error ?? "Apply failed")
      }
    } catch {
      setError("Apply failed")
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="ts-card space-y-6 rounded-2xl p-6">
      <div>
        <div className="text-xs font-semibold text-white/60">{campaign.brandName}</div>
        <h2 className="mt-1 text-xl font-bold text-white">{campaign.title}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <span className="rounded-full bg-[var(--ts-accent)]/20 px-3 py-1 text-xs font-semibold text-[var(--ts-accent)]">
            {campaign.category}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              campaign.status === "open"
                ? "bg-emerald-500/20 text-emerald-400"
                : "bg-white/10 text-white/70"
            }`}
          >
            {campaign.status}
          </span>
        </div>
      </div>

      <p className="text-sm text-white/80">{campaign.description}</p>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl bg-white/5 p-3">
          <div className="text-xs text-white/60">Budget</div>
          <div className="font-bold text-white">⭐ {campaign.budget.toLocaleString()}</div>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <div className="text-xs text-white/60">Reward / Creator</div>
          <div className="font-bold text-[var(--ts-accent)]">⭐ {campaign.rewardPerCreator.toLocaleString()}</div>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <div className="text-xs text-white/60">Slots</div>
          <div className="font-bold text-white">
            {campaign.filledSlots} / {campaign.totalSlots}
          </div>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <div className="text-xs text-white/60">Deadline</div>
          <div className="text-sm font-medium text-white">
            {new Date(campaign.deadline).toLocaleDateString()}
          </div>
        </div>
      </div>

      {campaign.requirements.length > 0 && (
        <div>
          <div className="text-sm font-semibold text-white">Requirements</div>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-white/80">
            {campaign.requirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {canApply && !applied && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
          <label className="block text-sm font-medium text-white">Message (optional)</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Why are you a good fit?"
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40"
            rows={3}
          />
          {error && <p className="text-sm text-amber-400">{error}</p>}
          <button
            onClick={handleApply}
            disabled={applying}
            className="w-full rounded-xl ts-btn-gradient px-4 py-3 font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {applying ? "Applying…" : "Apply to Campaign"}
          </button>
        </div>
      )}

      {applied && applicationStatus === "pending" && (
        <div className="rounded-xl bg-amber-500/20 p-4 text-center text-amber-400">
          Application pending. The brand will review your application.
        </div>
      )}
      {applied && applicationStatus === "rejected" && (
        <div className="rounded-xl bg-red-500/20 p-4 text-center text-red-400">
          Application was not accepted for this campaign.
        </div>
      )}

      {canSubmit && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="font-semibold text-white">Submit Content</div>
          {showSubmit ? (
            <>
              <input
                value={submitVideoId}
                onChange={(e) => setSubmitVideoId(e.target.value)}
                placeholder="Video ID (e.g. v1, v2)"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-white/40"
              />
              {error && <p className="text-sm text-amber-400">{error}</p>}
              <div className="flex gap-2">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 font-semibold text-white disabled:opacity-50"
                >
                  {submitting ? "Submitting…" : "Submit"}
                </button>
                <button
                  onClick={() => { setShowSubmit(false); setError(null); }}
                  className="rounded-xl bg-white/10 px-4 py-2 font-semibold text-white"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => setShowSubmit(true)}
              className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 font-semibold text-white"
            >
              Submit Video
            </button>
          )}
        </div>
      )}

      {!canApply && campaign.status === "open" && !userId && (
        <p className="text-sm text-white/60">Sign in to apply.</p>
      )}
    </div>
  )
}
