"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import type { Campaign } from "@/lib/campaignStore"
import type { TalentCategory } from "@/lib/types"

import { ALL_CATEGORY_SLUGS } from "@/lib/categoryLabels"

const CATEGORIES: TalentCategory[] = [...ALL_CATEGORY_SLUGS]

export default function BrandDashboardClient() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [applications, setApplications] = useState<
    Array<{
      id: string
      creatorId: string
      creatorHandle?: string
      creatorDisplayName?: string
      status: string
      message: string
    }>
  >([])
  const [submissions, setSubmissions] = useState<
    Array<{
      id: string
      creatorId: string
      videoId: string
      videoTitle?: string
      status: string
      feedback?: string
    }>
  >([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    brandName: "",
    title: "",
    description: "",
    category: "singing" as TalentCategory,
    budget: 5000,
    rewardPerCreator: 500,
    totalSlots: 5,
    requirements: "",
    deadline: "",
  })

  useEffect(() => {
    fetch("/api/campaign/list?openOnly=false")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { campaigns?: Campaign[] } | null) =>
        setCampaigns(Array.isArray(d?.campaigns) ? d.campaigns : []),
      )
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedCampaign) return
    Promise.all([
      fetch(`/api/campaign/${selectedCampaign.id}/applications`).then((r) =>
        r.ok ? r.json() : {},
      ),
      fetch(`/api/campaign/${selectedCampaign.id}/submissions`).then((r) =>
        r.ok ? r.json() : {},
      ),
    ]).then(([appData, subData]) => {
      const app = appData as { applications?: typeof applications }
      const sub = subData as { submissions?: typeof submissions }
      setApplications(Array.isArray(app.applications) ? app.applications : [])
      setSubmissions(Array.isArray(sub.submissions) ? sub.submissions : [])
    })
  }, [selectedCampaign])

  const handleCreate = async () => {
    setCreating(true)
    try {
      const res = await fetch("/api/campaign/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          requirements: form.requirements.split("\n").filter(Boolean),
          deadline: form.deadline || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        }),
      })
      const data = (await res.json()) as { success?: boolean; campaign?: Campaign }
      if (res.ok && data.campaign) {
        setCampaigns((prev) => [data.campaign!, ...prev])
        setShowCreate(false)
        setForm({
          brandName: "",
          title: "",
          description: "",
          category: "singing",
          budget: 5000,
          rewardPerCreator: 500,
          totalSlots: 5,
          requirements: "",
          deadline: "",
        })
      }
    } finally {
      setCreating(false)
    }
  }

  const handleApprove = async (campaignId: string, creatorId: string) => {
    const res = await fetch("/api/campaign/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, creatorId }),
    })
    if (res.ok) {
      setApplications((prev) =>
        prev.map((a) =>
          a.creatorId === creatorId ? { ...a, status: "approved" } : a,
        ),
      )
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaignId
            ? { ...c, filledSlots: c.filledSlots + 1, status: c.filledSlots + 1 >= c.totalSlots ? "closed" : c.status }
            : c,
        ),
      )
      if (selectedCampaign?.id === campaignId) {
        setSelectedCampaign((prev) =>
          prev ? { ...prev, filledSlots: prev.filledSlots + 1 } : null,
        )
      }
    }
  }

  const handleReject = async (campaignId: string, creatorId: string) => {
    const res = await fetch("/api/campaign/reject", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, creatorId }),
    })
    if (res.ok) {
      setApplications((prev) =>
        prev.map((a) =>
          a.creatorId === creatorId ? { ...a, status: "rejected" } : a,
        ),
      )
    }
  }

  const handleReview = async (submissionId: string, status: "approved" | "rejected", feedback?: string) => {
    const res = await fetch("/api/campaign/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId, status, feedback }),
    })
    if (res.ok) {
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, status } : s)),
      )
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={() => setShowCreate(true)}
          className="rounded-xl ts-btn-gradient px-4 py-2.5 font-semibold text-white transition hover:opacity-95"
        >
          Create Campaign
        </button>
      </div>

      {showCreate && (
        <div className="ts-card space-y-4 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white">New Campaign</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-white/60">Brand Name</label>
              <input
                value={form.brandName}
                onChange={(e) => setForm((f) => ({ ...f, brandName: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
                placeholder="Acme Inc"
              />
            </div>
            <div>
              <label className="block text-xs text-white/60">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
                placeholder="Summer Campaign"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-white/60">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
              rows={3}
              placeholder="Campaign brief..."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs text-white/60">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as TalentCategory }))}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-white/60">Budget (coins)</label>
              <input
                type="number"
                value={form.budget}
                onChange={(e) => setForm((f) => ({ ...f, budget: parseInt(e.target.value, 10) || 0 }))}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-white/60">Reward / Creator</label>
              <input
                type="number"
                value={form.rewardPerCreator}
                onChange={(e) => setForm((f) => ({ ...f, rewardPerCreator: parseInt(e.target.value, 10) || 0 }))}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-white/60">Total Slots</label>
              <input
                type="number"
                value={form.totalSlots}
                onChange={(e) => setForm((f) => ({ ...f, totalSlots: parseInt(e.target.value, 10) || 1 }))}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-white/60">Requirements (one per line)</label>
            <textarea
              value={form.requirements}
              onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white"
              rows={2}
              placeholder="1-2 min video&#10;Mention product"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCreate}
              disabled={creating}
              className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create"}
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="rounded-xl bg-white/10 px-4 py-2 font-semibold text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h3 className="mb-3 font-semibold text-white">Campaigns</h3>
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-white/5" />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <p className="text-sm text-white/60">No campaigns yet.</p>
          ) : (
            <div className="space-y-2">
              {campaigns.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCampaign(c)}
                  className={`w-full rounded-xl p-3 text-left transition ${
                    selectedCampaign?.id === c.id ? "bg-[var(--ts-accent)]/20" : "bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="font-medium text-white">{c.title}</div>
                  <div className="text-xs text-white/60">
                    {c.filledSlots}/{c.totalSlots} · {c.status}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          {selectedCampaign ? (
            <div className="space-y-6">
              <div className="ts-card rounded-2xl p-4">
                <h4 className="font-semibold text-white">{selectedCampaign.title}</h4>
                <p className="mt-1 text-sm text-white/70">{selectedCampaign.description}</p>
                <div className="mt-2 text-xs text-white/60">
                  ⭐ {selectedCampaign.rewardPerCreator} per creator · {selectedCampaign.filledSlots}/{selectedCampaign.totalSlots} filled
                </div>
              </div>

              <div className="ts-card rounded-2xl p-4">
                <h4 className="mb-3 font-semibold text-white">Applications</h4>
                {applications.length === 0 ? (
                  <p className="text-sm text-white/60">No applications yet.</p>
                ) : (
                  <div className="space-y-2">
                    {applications.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2"
                      >
                        <div>
                          <div className="font-medium text-white">
                            {a.creatorDisplayName ?? a.creatorId} @{a.creatorHandle}
                          </div>
                          {a.message && (
                            <div className="text-xs text-white/60">{a.message}</div>
                          )}
                        </div>
                        <div className="flex gap-2">
                          {a.status === "pending" && (
                            <>
                              <button
                                onClick={() => handleApprove(selectedCampaign.id, a.creatorId)}
                                className="rounded-lg bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-400"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReject(selectedCampaign.id, a.creatorId)}
                                className="rounded-lg bg-red-500/20 px-2 py-1 text-xs font-semibold text-red-400"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {a.status !== "pending" && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs ${
                                a.status === "approved" ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
                              }`}
                            >
                              {a.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ts-card rounded-2xl p-4">
                <h4 className="mb-3 font-semibold text-white">Submissions</h4>
                {submissions.length === 0 ? (
                  <p className="text-sm text-white/60">No submissions yet.</p>
                ) : (
                  <div className="space-y-2">
                    {submissions.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2"
                      >
                        <div>
                          <VideoLink
                            href={`/video/${s.videoId}`}
                            videoId={s.videoId}
                            className="font-medium text-white hover:underline"
                          >
                            {s.videoTitle ?? s.videoId}
                          </VideoLink>
                        </div>
                        <div className="flex gap-2">
                          {s.status === "submitted" && (
                            <>
                              <button
                                onClick={() => handleReview(s.id, "approved")}
                                className="rounded-lg bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-400"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReview(s.id, "rejected")}
                                className="rounded-lg bg-red-500/20 px-2 py-1 text-xs font-semibold text-red-400"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {s.status !== "submitted" && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs ${
                                s.status === "approved" ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
                              }`}
                            >
                              {s.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-white/60">
              Select a campaign
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
