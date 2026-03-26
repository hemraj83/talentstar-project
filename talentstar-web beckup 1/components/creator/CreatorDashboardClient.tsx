"use client"

import { useState, useEffect } from "react"
import type { Creator, CreatorTalentType } from "@/lib/types"
import {
  CREATOR_SETTINGS_DEFAULTS,
  type CreatorSettings,
  type CreatorSettingsPatch,
} from "@/lib/creatorSettingsTypes"
import { CREATOR_TALENT_TYPE_OPTIONS } from "@/lib/parseCategory"
import EarningsDashboard from "./EarningsDashboard"
import CreatorGoalForm from "./CreatorGoalForm"

export default function CreatorDashboardClient({
  creators,
}: {
  creators: Creator[]
}) {
  const [selectedId, setSelectedId] = useState(creators[0]?.id ?? "")
  const [settings, setSettings] = useState<CreatorSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [trustInfo, setTrustInfo] = useState<{
    trustScore: number
    faceVerified: boolean
    maxUploadsPerDay: number
    monetizationUnlocked: boolean
    monetizationMinTrust: number
    reportCount: number
    duplicateFlagCount: number
    spamStrikeCount: number
  } | null>(null)

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    fetch(`/api/creator/trust?creatorId=${encodeURIComponent(selectedId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && typeof d?.trustScore === "number") setTrustInfo(d)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [selectedId])

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    fetch(`/api/creator/settings?creatorId=${encodeURIComponent(selectedId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setSettings(d)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [selectedId])

  const handleSave = async (updates: CreatorSettingsPatch) => {
    if (!selectedId || !settings) return
    setSaving(true)
    setSaved(false)
    try {
      const res = await fetch("/api/creator/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorId: selectedId, ...updates }),
      })
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    } finally {
      setSaving(false)
    }
  }

  if (creators.length === 0) {
    return (
      <div className="ts-card rounded-2xl p-6 text-center text-white/60">
        No creator profiles available.
      </div>
    )
  }

  const s = settings ?? CREATOR_SETTINGS_DEFAULTS

  return (
    <div className="ts-card rounded-2xl p-6">
      <div className="mb-4">
        <label className="block text-xs font-semibold text-white/60">Creator</label>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="mt-1 w-full max-w-xs rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-[var(--ts-accent)]/50 focus:outline-none"
        >
          {creators.map((c) => (
            <option key={c.id} value={c.id}>
              @{c.handle} — {c.displayName}
            </option>
          ))}
        </select>
      </div>

      {trustInfo ? (
        <div className="mb-6 rounded-2xl border border-white/10 bg-gradient-to-br from-sky-500/10 to-violet-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-white/50">
                AI Trust Score
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-white">{trustInfo.trustScore}</span>
                <span className="text-sm text-white/50">/ 100</span>
                {trustInfo.faceVerified ? (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-200">
                    Face verified
                  </span>
                ) : (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">
                    Face not verified
                  </span>
                )}
              </div>
            </div>
            <div className="text-right text-xs text-white/60">
              <div>Up to {trustInfo.maxUploadsPerDay} uploads/day</div>
              <div className="mt-1">
                {trustInfo.monetizationUnlocked ? (
                  <span className="text-emerald-200">Monetization unlocked</span>
                ) : (
                  <span>
                    Reach {trustInfo.monetizationMinTrust}+ trust for tips & payouts
                  </span>
                )}
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-white/45">
            Score rises with face verification, retention, and positive engagement; it drops with
            reports, duplicate flags, and spam strikes. Used in feed ranking—not a static badge.
          </p>
          {(trustInfo.reportCount > 0 ||
            trustInfo.duplicateFlagCount > 0 ||
            trustInfo.spamStrikeCount > 0) && (
            <div className="mt-2 text-xs text-amber-200/70">
              Signals: reports {trustInfo.reportCount}, duplicate flags {trustInfo.duplicateFlagCount}
              , spam strikes {trustInfo.spamStrikeCount}
            </div>
          )}
        </div>
      ) : null}

      <div className="space-y-6">
        <section>
          <h3 className="mb-3 text-sm font-semibold text-white">Inspiring Talent</h3>
          <p className="mb-3 text-xs text-white/50">
            Open to everyone—highlight your journey and inspiration. Your story shows on your profile
            (not a second badge). +20% discovery boost; still in the main feed and trending.
          </p>
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={s.isInspiring}
                onChange={(e) => handleSave({ isInspiring: e.target.checked })}
                className="rounded border-white/20"
              />
              <span className="text-sm text-white/90">Join Inspiring Talent</span>
            </label>
            <div>
              <label className="block text-xs text-white/60">Talent type (skill)</label>
              <select
                value={s.talentType ?? ""}
                onChange={(e) => {
                  const v = e.target.value
                  handleSave({
                    talentType: v === "" ? null : (v as CreatorTalentType),
                  })
                }}
                className="mt-1 w-full max-w-sm rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-[var(--ts-accent)]/50 focus:outline-none"
              >
                <option value="">Not set</option>
                {CREATOR_TALENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-white/60">
                Inspiring story (optional — profile highlight when Inspiring is on)
              </label>
              <textarea
                key={`${selectedId}-${s.story ?? ""}`}
                defaultValue={s.story ?? ""}
                onBlur={(e) => handleSave({ story: e.target.value.trim() || null })}
                rows={4}
                maxLength={4000}
                placeholder="What drives you—fans see this in your Inspiring story callout."
                className="mt-1 w-full max-w-lg rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-[var(--ts-accent)]/50 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-white">Limitless Talent</h3>
          <p className="mb-3 text-xs text-white/50">
            For differently-abled creators (self-attested). Identity-led program: badge on profile,
            +20% boost, homepage spotlight, and stricter comment moderation—not the same as
            Inspiring (story). Each video is placed in only one program row on the home feed.
          </p>
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={s.isLimitlessTalent}
                onChange={(e) => handleSave({ isLimitlessTalent: e.target.checked })}
                className="rounded border-white/20"
              />
              <span className="text-sm text-white/90">Join Limitless Talent program</span>
            </label>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-white">Paywall</h3>
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={s.defaultIsLocked}
                onChange={(e) => handleSave({ defaultIsLocked: e.target.checked })}
                className="rounded border-white/20"
              />
              <span className="text-sm text-white/90">Lock content by default</span>
            </label>
            <div>
              <label className="block text-xs text-white/60">Unlock price (100–5000 coins)</label>
              <input
                type="number"
                min={100}
                max={5000}
                value={s.defaultUnlockPrice}
                onChange={(e) =>
                  handleSave({ defaultUnlockPrice: parseInt(e.target.value, 10) || 500 })
                }
                onBlur={(e) => {
                  const v = Math.max(100, Math.min(5000, parseInt(e.target.value, 10) || 500))
                  handleSave({ defaultUnlockPrice: v })
                }}
                className="mt-1 w-32 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-white/60">Preview duration (seconds)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={s.previewDuration}
                onChange={(e) =>
                  handleSave({ previewDuration: parseInt(e.target.value, 10) || 10 })
                }
                className="mt-1 w-24 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-white">Comment Unlock</h3>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={s.commentUnlockEnabled}
              onChange={(e) => handleSave({ commentUnlockEnabled: e.target.checked })}
              className="rounded border-white/20"
            />
            <span className="text-sm text-white/90">
              Require coins after first comment (100 coins)
            </span>
          </label>
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-white">Funding Goal</h3>
          <CreatorGoalForm creatorId={selectedId} />
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-white">Tips</h3>
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={s.tipEnabled}
                onChange={(e) => handleSave({ tipEnabled: e.target.checked })}
                className="rounded border-white/20"
              />
              <span className="text-sm text-white/90">Enable tips</span>
            </label>
            <div>
              <label className="block text-xs text-white/60">Minimum tip (coins)</label>
              <input
                type="number"
                min={100}
                max={10000}
                value={s.minTipAmount}
                onChange={(e) =>
                  handleSave({ minTipAmount: parseInt(e.target.value, 10) || 100 })
                }
                className="mt-1 w-32 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </section>

        {saved && (
          <p className="text-sm text-emerald-400">Settings saved.</p>
        )}
      </div>

      {selectedId && (
        <div className="mt-8">
          <EarningsDashboard creatorId={selectedId} />
        </div>
      )}
    </div>
  )
}
