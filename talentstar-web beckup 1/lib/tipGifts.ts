/**
 * TikTok-style gift presets for tips (client + display). Amounts match server min tip tiers.
 */

export type TipGiftId = "spark" | "heart" | "rose" | "rocket" | "crown" | "galaxy"

export type TipGiftPreset = {
  id: TipGiftId
  label: string
  emoji: string
  amount: number
  accent: string
}

export const TIP_GIFT_PRESETS: readonly TipGiftPreset[] = [
  { id: "spark", label: "Spark", emoji: "✨", amount: 100, accent: "#fbbf24" },
  { id: "heart", label: "Love", emoji: "💕", amount: 500, accent: "#f472b6" },
  { id: "rose", label: "Rose", emoji: "🌹", amount: 1000, accent: "#e11d48" },
  { id: "rocket", label: "Rocket", emoji: "🚀", amount: 2500, accent: "#38bdf8" },
  { id: "crown", label: "Royal", emoji: "👑", amount: 5000, accent: "#fcd34d" },
  { id: "galaxy", label: "Galaxy", emoji: "🌌", amount: 10000, accent: "#a78bfa" },
] as const

export function getTipGiftPreset(id: string): TipGiftPreset | undefined {
  return TIP_GIFT_PRESETS.find((g) => g.id === id)
}
