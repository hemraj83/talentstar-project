/**
 * Inject ads into video feed – after every 5 videos, insert 1 ad.
 */

import type { TalentVideo } from "@/lib/types"
import type { AdRecord } from "@/lib/ads"
import { getAdForFeed } from "@/lib/ads"

const VIDEOS_BETWEEN_ADS = 5

export type FeedItem =
  | { type: "video"; video: TalentVideo }
  | { type: "ad"; ad: AdRecord }

/** Interleave ads after every N videos. Uses category of last video for ad matching. */
export async function injectAdsIntoFeed(
  videos: TalentVideo[],
  excludeAdIds: string[] = [],
): Promise<FeedItem[]> {
  if (videos.length === 0) return []

  const items: FeedItem[] = []
  const usedAdIds: string[] = [...excludeAdIds]

  for (let i = 0; i < videos.length; i++) {
    items.push({ type: "video", video: videos[i] })

    const shouldInsertAd =
      (i + 1) % VIDEOS_BETWEEN_ADS === 0 && i + 1 < videos.length
    if (shouldInsertAd) {
      const prevVideo = videos[i]
      const category = prevVideo?.category
      const ad = await getAdForFeed(category, usedAdIds)
      if (ad) {
        items.push({ type: "ad", ad })
        usedAdIds.push(ad.id)
      }
    }
  }

  return items
}
