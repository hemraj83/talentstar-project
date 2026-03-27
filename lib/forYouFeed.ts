import type { Creator, TalentVideo } from "@/lib/types"
import { forYouRawScore } from "@/lib/forYouScore"
import type { UserTaste } from "@/lib/userTasteStore"

/**
 * Greedy reorder: prefer next item whose creator differs from last two picks.
 */
export function diversifyByCreator(sortedDesc: TalentVideo[]): TalentVideo[] {
  const pool = [...sortedDesc]
  const out: TalentVideo[] = []
  const recent: string[] = []

  while (pool.length) {
    const avoid = new Set(recent.slice(-2))
    let idx = pool.findIndex((v) => !avoid.has(v.creatorId))
    if (idx < 0) idx = 0
    const [pick] = pool.splice(idx, 1)
    out.push(pick)
    recent.push(pick.creatorId)
    if (recent.length > 2) recent.shift()
  }
  return out
}

/** Light pass: reduce back-to-back same category when a swap exists later. */
export function lightCategoryMix(list: TalentVideo[]): TalentVideo[] {
  const arr = [...list]
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].category === arr[i - 1].category) {
      const j = arr.findIndex(
        (v, k) => k > i && v.category !== arr[i - 1].category,
      )
      if (j > i) {
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
      }
    }
  }
  return arr
}

function isShort(v: TalentVideo): boolean {
  // Treat <= 60s as Shorts-like content for diversity mixing.
  return v.durationSeconds <= 60
}

/** Light pass: reduce back-to-back same content type (Shorts vs long). */
export function lightContentTypeMix(list: TalentVideo[]): TalentVideo[] {
  const arr = [...list]
  for (let i = 1; i < arr.length; i++) {
    if (isShort(arr[i]) === isShort(arr[i - 1])) {
      const j = arr.findIndex((v, k) => k > i && isShort(v) !== isShort(arr[i - 1]))
      if (j > i) {
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
      }
    }
  }
  return arr
}

export function buildForYouRanking(
  videos: TalentVideo[],
  taste: UserTaste | null,
  followedCreatorIds?: Set<string>,
  creatorById?: Map<string, Creator>,
  trustByCreator?: Map<string, number>,
): TalentVideo[] {
  const scored = videos
    .map((v) => ({
      v,
      score: forYouRawScore(
        v,
        taste,
        followedCreatorIds,
        creatorById,
        trustByCreator?.get(v.creatorId) ?? 1,
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.v)

  return lightContentTypeMix(lightCategoryMix(diversifyByCreator(scored)))
}
