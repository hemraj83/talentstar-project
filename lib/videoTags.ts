import type { CreatorTalentType, TalentCategory } from "@/lib/types"

/** Secondary tags only; drops duplicates and the primary when it is a skill category. */
export function normalizeSecondaryTags(
  primary: TalentCategory,
  tags: readonly CreatorTalentType[] | null | undefined,
): CreatorTalentType[] {
  if (!tags?.length) return []
  const seen = new Set<string>()
  const out: CreatorTalentType[] = []
  for (const t of tags) {
    if (seen.has(t)) continue
    if (primary === t) continue
    seen.add(t)
    out.push(t)
  }
  return out
}
