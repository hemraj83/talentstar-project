import { NextResponse } from "next/server"
import { creators, videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { parseOriginParam } from "@/lib/contentOriginFilter"
import { filterByCategory, filterByContentType } from "@/lib/filters"
import { buildInspiringRanking } from "@/lib/inspiringRanking"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { sortShortsByPopular, buildCategorySpotlight } from "@/lib/homeDiscoveryRanking"
import type { VideoWithCreator } from "@/lib/videoApiTypes"
import type { TalentVideo } from "@/lib/types"
import { parseTalentCategory } from "@/lib/parseCategory"

function withCreator(
  v: TalentVideo,
  creatorMap: Map<string, { displayName: string }>,
): VideoWithCreator {
  return {
    ...v,
    creatorName: creatorMap.get(v.creatorId)?.displayName ?? "TalentStar Creator",
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get("type")
    const category = searchParams.get("category")
    const sort = searchParams.get("sort")
    const wantsSpotlight =
      searchParams.get("spotlight") === "1" || category === "trending"
    const origin = parseOriginParam(searchParams.get("origin"))
    const limit = Math.min(48, Math.max(1, Number(searchParams.get("limit")) || 24))

    const uploads = await getUploads()
    const uploadedVideos = uploads.map(uploadedToTalentVideo)
    const merged = await applyEngagementToVideos([...uploadedVideos, ...videos])
    const creatorsEnriched = await enrichCreatorsWithSettings(creators)
    const creatorMap = creatorMapFromList(creatorsEnriched)
    const trustMap = await getTrustMultiplierMapForVideos(merged)
    const pool = filterByContentType(merged, origin)

    /** Inspiring program: /api/videos?category=inspiring */
    if (category === "inspiring") {
      const ranked = buildInspiringRanking(pool, creatorMap, trustMap)
      const slice = ranked.slice(0, limit).map((v) => withCreator(v, creatorMap))
      return NextResponse.json(
        { videos: slice, algorithm: "inspiring_engagement" },
        { headers: { "Cache-Control": "s-maxage=30, stale-while-revalidate=120" } },
      )
    }

    /** Category spotlight: /api/videos?spotlight=1 or ?category=trending */
    if (wantsSpotlight) {
      const n = Math.min(6, Math.max(1, Number(searchParams.get("categories")) || 3))
      const picks = buildCategorySpotlight(pool, creatorMap, trustMap, n)
      const out = picks.map(({ category: cat, video }) => ({
        category: cat,
        video: withCreator(video, creatorMap),
      }))
      return NextResponse.json(
        { videos: [], spotlight: out, algorithm: "category_spotlight" },
        { headers: { "Cache-Control": "s-maxage=30, stale-while-revalidate=120" } },
      )
    }

    let result: TalentVideo[] = pool

    if (type === "shorts") {
      result = pool.filter((v) => v.durationSeconds > 0 && v.durationSeconds <= 60)
      if (sort === "popular") {
        result = sortShortsByPopular(result)
      }
      if (category && category !== "trending") {
        const cat = parseTalentCategory(category)
        if (cat) result = filterByCategory(result, cat)
      }
    } else if (category === "limitless") {
      result = pool.filter((v) => {
        if (v.category === "limitless") return true
        const c = creatorMap.get(v.creatorId)
        return Boolean(c?.isLimitlessTalent)
      })
    } else if (type === "ai") {
      result = pool.filter((v) => v.contentType === "ai")
      if (category && category !== "trending") {
        const cat = parseTalentCategory(category)
        if (cat) result = filterByCategory(result, cat)
      }
    } else if (category && category !== "trending") {
      const cat = parseTalentCategory(category)
      if (cat) result = filterByCategory(pool, cat)
    }

    const out: VideoWithCreator[] = result.slice(0, limit).map((v) => withCreator(v, creatorMap))

    return NextResponse.json(
      { videos: out },
      { headers: { "Cache-Control": "s-maxage=30, stale-while-revalidate=120" } },
    )
  } catch (err) {
    console.error("Videos API error:", err)
    return NextResponse.json({ videos: [] as VideoWithCreator[] }, { status: 200 })
  }
}
