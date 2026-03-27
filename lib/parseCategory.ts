import type { CreatorTalentType, TalentCategory } from "@/lib/types"
import { ALL_CATEGORY_SLUGS } from "@/lib/categoryLabels"

const SLUG_SET = new Set<string>(ALL_CATEGORY_SLUGS)

const LEGACY_TO_SLUG: Record<string, TalentCategory> = {
  "Unique Skills": "unique",
  Singing: "singing",
  "Voice Talent": "voice",
  Dance: "dance",
  Magic: "magic",
  Mathematics: "math",
  AI: "math",
  Ai: "math",
  ai: "math",
  "Inspiring Talent": "inspiring",
  limitless_talent: "limitless",
  Acting: "acting",
  Comedy: "comedy",
  Gymnastics: "gymnastics",
  "Yoga / Martial Arts": "yoga",
  Live: "unique",
}

const CREATOR_TALENT_SLUGS: CreatorTalentType[] = [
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
]

export const CREATOR_TALENT_TYPE_OPTIONS: readonly CreatorTalentType[] = CREATOR_TALENT_SLUGS

/** Normalize legacy category string to slug. */
export function toCategorySlug(value: string | undefined): TalentCategory {
  if (!value) return "unique"
  const lower = value.toLowerCase().trim()
  if (lower === "ai") return "math"
  if (SLUG_SET.has(lower)) return lower as TalentCategory
  return (LEGACY_TO_SLUG[value] ?? "unique") as TalentCategory
}

export function parseTalentCategory(value: unknown): TalentCategory | null {
  if (typeof value !== "string") return null
  const raw = value.trim()
  const slug = raw.toLowerCase()
  if (slug === "live") return null
  if (slug === "ai") return "math"
  if (SLUG_SET.has(slug)) return slug as TalentCategory
  return LEGACY_TO_SLUG[raw] ?? null
}

export function parseCreatorTalentType(value: unknown): CreatorTalentType | null {
  if (typeof value !== "string") return null
  const slug = value.toLowerCase().trim()
  if (slug === "ai") return "math"
  return CREATOR_TALENT_SLUGS.includes(slug as CreatorTalentType)
    ? (slug as CreatorTalentType)
    : null
}
