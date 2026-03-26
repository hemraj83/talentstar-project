import type { ArenaBattle } from "@/lib/battleTypes"

export function playerLabel(b: ArenaBattle, slot: "a" | "b"): string {
  const p = b.participants.find((x) => x.slot === slot)
  if (!p) return slot === "a" ? "Player A" : "Player B"
  if (b.participantMode === "ai" && slot === "b" && b.aiLabel) return b.aiLabel
  return `Talent ${p.userId.slice(-6)}`
}

export function scaledViewerCount(b: ArenaBattle): number {
  return Math.max(10_000, b.audienceCount * 420 + 9600 + (b.battleId.length % 9) * 120)
}

export function scoreDiffPercent(b: ArenaBattle): number | null {
  const hi = Math.max(b.scores.sideA, b.scores.sideB)
  const lo = Math.min(b.scores.sideA, b.scores.sideB)
  if (hi <= 0) return null
  return ((hi - lo) / hi) * 100
}
