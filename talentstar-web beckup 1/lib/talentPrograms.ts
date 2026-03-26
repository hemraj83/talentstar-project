import type { Creator, TalentCategory, TalentVideo } from "@/lib/types"

export type SpotlightProgram = "inspiring" | "limitless"

/**
 * Each video appears in at most one program row: primary global category wins, then creator tags.
 * Generic videos from dual-tagged creators go to Limitless first (identity program), then Inspiring.
 */
export function spotlightProgramForVideo(
  v: TalentVideo,
  creator?: Creator | null,
): SpotlightProgram | null {
  if (v.category === "limitless") return "limitless"
  if (v.category === "inspiring") return "inspiring"
  if (creator?.isLimitlessTalent) return "limitless"
  if (creator?.isInspiring) return "inspiring"
  return null
}

/** Order by primary category match to program, then preserve For You order. */
export function pickSpotlightVideos(
  rankedAll: TalentVideo[],
  program: SpotlightProgram,
  creatorById: Map<string, Creator>,
  limit: number,
): TalentVideo[] {
  const primaryCat: TalentCategory =
    program === "inspiring" ? "inspiring" : "limitless"
  const indexed = rankedAll
    .map((v, i) => ({ v, i }))
    .filter(
      ({ v }) => spotlightProgramForVideo(v, creatorById.get(v.creatorId)) === program,
    )
  indexed.sort((a, b) => {
    const pa = a.v.category === primaryCat ? 0 : 1
    const pb = b.v.category === primaryCat ? 0 : 1
    if (pa !== pb) return pa - pb
    return a.i - b.i
  })
  return indexed.slice(0, limit).map((x) => x.v)
}
