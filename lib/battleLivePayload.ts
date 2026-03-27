import type { ArenaBattle } from "@/lib/battleTypes"
import { getBattle, tickBattleLifecycle } from "@/lib/battleStore"

export type BattlePsychologyPayload = {
  nearWin: boolean
  urgencySeconds: number | null
}

export async function buildBattleLivePayload(battleId: string): Promise<{
  battle: ArenaBattle
  psychology: BattlePsychologyPayload
} | null> {
  let b = await getBattle(battleId)
  if (!b) return null
  b = (await tickBattleLifecycle(battleId)) ?? b
  const total = b.scores.sideA + b.scores.sideB
  const diff =
    total > 0
      ? Math.abs(b.scores.sideA - b.scores.sideB) / Math.max(b.scores.sideA, b.scores.sideB, 0.001)
      : 0
  const nearWin = diff < 0.03 && b.status === "live"
  return {
    battle: b,
    psychology: {
      nearWin,
      urgencySeconds:
        b.status === "live" && b.liveEndsAtISO
          ? Math.max(0, Math.floor((Date.parse(b.liveEndsAtISO) - Date.now()) / 1000))
          : null,
    },
  }
}
