import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { listCampaigns } from "@/lib/campaignStore"
import type { TalentCategory } from "@/lib/types"

const CACHE_TTL_MS = 60_000
const cache = new Map<string, { expiresAt: number; data: Awaited<ReturnType<typeof listCampaigns>> }>()

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category") as TalentCategory | null
    const trending = searchParams.get("trending") === "true"
    const openOnly = searchParams.get("openOnly") !== "false"

    const cacheKey = `${category ?? "all"}|${trending}|${openOnly}`
    const cached = cache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json({ campaigns: cached.data })
    }

    const campaigns = await listCampaigns({
      category: category ?? undefined,
      trending,
      openOnly,
    })

    if (cache.size > 50) cache.clear()
    cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: campaigns })

    return NextResponse.json({ campaigns })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/list" })
    return apiError("Campaign list failed", 500)
  }
}
