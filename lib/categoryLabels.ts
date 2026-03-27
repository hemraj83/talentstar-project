import type { TalentCategory } from "@/lib/types"

const LABELS: Record<TalentCategory, string> = {
  singing: "Singing",
  dance: "Dance",
  acting: "Acting",
  comedy: "Comedy",
  magic: "Magic",
  gymnastics: "Gymnastics",
  yoga: "Yoga / Martial Arts",
  voice: "Voice Talent",
  math: "Mathematics",
  unique: "Unique Skills",
  inspiring: "Inspiring Talent",
  limitless: "Limitless Talent",
}

export function categoryDisplayLabel(c: TalentCategory): string {
  return LABELS[c] ?? c
}

/** All talent category slugs for iteration (VOD). */
export const ALL_CATEGORY_SLUGS: TalentCategory[] = [
  "singing",
  "dance",
  "acting",
  "comedy",
  "magic",
  "gymnastics",
  "yoga",
  "voice",
  "math",
  "unique",
  "inspiring",
  "limitless",
]
