"use client"

import { useEffect, useState } from "react"
import TipButton from "@/components/talent/TipButton"

export default function CreatorGoalFunding({
  creatorId,
  creatorHandle,
  videoId,
}: {
  creatorId: string
  creatorHandle?: string
  videoId?: string
}) {
  const [goal, setGoal] = useState<{
    goalAmount: number
    goalTitle: string
    currentAmount: number
    goalInrApprox?: string
    currentInrApprox?: string
  } | null>(null)

  useEffect(() => {
    if (!creatorId) return
    fetch(`/api/creator/goal?creatorId=${encodeURIComponent(creatorId)}`)
      .then((r) => r.json())
      .then(
        (d: {
          goal?: {
            goalAmount: number
            goalTitle: string
            currentAmount: number
            goalInrApprox?: string
            currentInrApprox?: string
          }
        }) => {
          const g = d.goal
          if (g && g.goalAmount > 0) setGoal(g)
        },
      )
      .catch(() => {})
  }, [creatorId])

  if (!goal) return null

  const pct = Math.min(100, Math.round((goal.currentAmount / goal.goalAmount) * 100))

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-white">{goal.goalTitle}</span>
        <span className="text-right text-xs text-white/60">
          <span className="block">
            {goal.currentAmount.toLocaleString()} / {goal.goalAmount.toLocaleString()} ⭐
          </span>
          {goal.goalInrApprox && goal.currentInrApprox ? (
            <span className="mt-0.5 block text-[11px] text-emerald-200/90">
              ≈ {goal.currentInrApprox} / {goal.goalInrApprox} (INR)
            </span>
          ) : null}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full ts-progress-gradient transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 text-center text-xs font-semibold text-[var(--ts-accent)]">
        {pct}% funded
      </div>
      {pct < 100 && goal.goalAmount > 0 && (
        <div className="mt-3 flex justify-center">
          <TipButton
            toUserId={creatorId}
            videoId={videoId}
            creatorHandle={creatorHandle}
            label="Support this goal"
          />
        </div>
      )}
    </div>
  )
}
