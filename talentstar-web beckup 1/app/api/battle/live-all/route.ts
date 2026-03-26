import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { getBattleActiveCache, setBattleActiveCache } from "@/lib/battleCache"
import { listActiveBattles } from "@/lib/battleStore"

const CACHE_TTL_MS = 15_000

/** Active battles for homepage featured tile (same cache as /api/battles). */
export async function GET() {
  try {
    const cached = getBattleActiveCache()
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json(
        { battles: cached.data },
        { headers: { "Cache-Control": "s-maxage=15, stale-while-revalidate=30" } },
      )
    }

    const battles = await listActiveBattles()
    setBattleActiveCache(battles, CACHE_TTL_MS)
    return NextResponse.json(
      { battles },
      { headers: { "Cache-Control": "s-maxage=15, stale-while-revalidate=30" } },
    )
  } catch (e) {
    logApiError(e, { route: "/api/battle/live-all GET" })
    return NextResponse.json({ battles: [] }, { status: 200 })
  }
}
