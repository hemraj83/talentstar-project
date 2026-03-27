import type { Creator, TalentCategory, TalentVideo } from "@/lib/types"
import type { UserTaste } from "@/lib/userTasteStore"
import type { UserSignalsData } from "@/lib/userSignals"
import type { UserWatchHistory } from "@/lib/watchHistory"
import { buildForYouRanking } from "@/lib/forYouFeed"

/**
 * Merge taste affinity with watch-history signals (FYP) and explicit likes/watch from userSignals.
 */
function mergeTasteFromBehavior(
  taste: UserTaste | null,
  signals: UserSignalsData,
  history: UserWatchHistory,
): UserTaste {
  const base: UserTaste = taste
    ? { watchByVideo: { ...taste.watchByVideo }, categoryAffinity: { ...taste.categoryAffinity } }
    : { watchByVideo: {}, categoryAffinity: {} }

  for (const { category, watchSec } of signals.topCategories) {
    const bump = Math.min(8, watchSec / 60)
    base.categoryAffinity[category] = (base.categoryAffinity[category] ?? 0) + bump
  }

  for (const sig of Object.values(signals.videos)) {
    if (sig.liked) {
      base.categoryAffinity[sig.category] = (base.categoryAffinity[sig.category] ?? 0) + 4
    }
    if (sig.watchTimeSeconds > 20) {
      base.categoryAffinity[sig.category] =
        (base.categoryAffinity[sig.category] ?? 0) + Math.min(6, sig.watchTimeSeconds / 120)
    }
  }

  const catWatch: Partial<Record<TalentCategory, number>> = {}
  for (const e of history.entries.slice(-80)) {
    catWatch[e.category] = (catWatch[e.category] ?? 0) + e.watchTimeSeconds
  }
  for (const [c, sec] of Object.entries(catWatch)) {
    const bump = Math.min(10, sec / 120)
    const k = c as TalentCategory
    base.categoryAffinity[k] = (base.categoryAffinity[k] ?? 0) + bump
  }

  return base
}

function hasHomeBehaviorSignals(
  signals: UserSignalsData,
  history: UserWatchHistory,
): boolean {
  return (
    history.entries.length > 0 ||
    Object.keys(signals.videos).length > 0 ||
    signals.topCategories.length > 0
  )
}

/**
 * Home "Recommended" row: For You ranking with taste + watch history + signals (likes, watch time per video).
 */
export function buildHomeRecommendedOrder(
  videos: TalentVideo[],
  taste: UserTaste | null,
  signals: UserSignalsData,
  history: UserWatchHistory,
  followedCreatorIds: Set<string>,
  creatorById: Map<string, Creator>,
  trustByCreator?: Map<string, number>,
): TalentVideo[] {
  const mergedTaste = hasHomeBehaviorSignals(signals, history)
    ? mergeTasteFromBehavior(taste, signals, history)
    : taste

  return buildForYouRanking(
    videos,
    mergedTaste,
    followedCreatorIds,
    creatorById,
    trustByCreator,
  )
}
