/**
 * Gift presets for tips — amounts are Star Coins only (no rupee UI).
 */

export type TipGiftId = "heart" | "fire" | "star" | "rocket" | "crown" | "diamond"

export type TipGiftPreset = {
  id: TipGiftId
  label: string
  emoji: string
  amount: number
  accent: string
}

export const TIP_GIFT_PRESETS: readonly TipGiftPreset[] = [
  { id: "heart", label: "Heart", emoji: "❤️", amount: 100, accent: "#fb7185" },
  { id: "fire", label: "Fire", emoji: "🔥", amount: 500, accent: "#fb923c" },
  { id: "star", label: "Star", emoji: "⭐", amount: 1000, accent: "#fde047" },
  { id: "rocket", label: "Rocket", emoji: "🚀", amount: 2000, accent: "#38bdf8" },
  { id: "crown", label: "Crown", emoji: "👑", amount: 5000, accent: "#fcd34d" },
  { id: "diamond", label: "Diamond", emoji: "💎", amount: 10000, accent: "#a5f3fc" },
] as const

export const MIN_TIP_COINS = Math.min(...TIP_GIFT_PRESETS.map((g) => g.amount))

export function getTipGiftPreset(id: string): TipGiftPreset | undefined {
  return TIP_GIFT_PRESETS.find((g) => g.id === id)
}
