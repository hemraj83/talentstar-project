"use client"

import { useState, useEffect } from "react"

export default function CreatorGoalForm({ creatorId }: { creatorId: string }) {
  const [goalAmount, setGoalAmount] = useState(5000)
  const [goalTitle, setGoalTitle] = useState("")
  const [currentAmount, setCurrentAmount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!creatorId) return
    fetch(`/api/creator/goal?creatorId=${encodeURIComponent(creatorId)}`)
      .then((r) => r.json())
      .then((d: { goal?: { goalAmount: number; goalTitle: string; currentAmount: number } }) => {
        const g = d.goal
        if (g) {
          setGoalAmount(g.goalAmount)
          setGoalTitle(g.goalTitle)
          setCurrentAmount(g.currentAmount)
        }
      })
      .catch(() => {})
  }, [creatorId])

  const handleSave = async () => {
    if (!creatorId || !goalTitle.trim()) return
    setSaving(true)
    setSaved(false)
    try {
      const res = await fetch("/api/creator/goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorId,
          goalAmount,
          goalTitle: goalTitle.trim(),
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { goal?: { currentAmount: number } }
        setCurrentAmount(data.goal?.currentAmount ?? 0)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs text-white/60">Goal title</label>
        <input
          value={goalTitle}
          onChange={(e) => setGoalTitle(e.target.value)}
          placeholder="e.g. New microphone"
          className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-white/60">Goal amount (coins)</label>
        <input
          type="number"
          min={100}
          value={goalAmount}
          onChange={(e) => setGoalAmount(parseInt(e.target.value, 10) || 0)}
          className="mt-1 w-32 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
        />
      </div>
      {goalTitle && (
        <div className="text-xs text-white/60">
          Progress: {currentAmount.toLocaleString()} / {goalAmount.toLocaleString()} ⭐
        </div>
      )}
      <button
        onClick={handleSave}
        disabled={saving || !goalTitle.trim()}
        className="rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {saving ? "Saving…" : saved ? "Saved" : "Save goal"}
      </button>
    </div>
  )
}
