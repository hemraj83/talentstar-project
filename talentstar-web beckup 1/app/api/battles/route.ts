import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { getBattleActiveCache, setBattleActiveCache } from "@/lib/battleCache"
import { listActiveBattles, rebuildActiveBattleCache } from "@/lib/battleStore"
import { getLeaderboardTop } from "@/lib/battleLeaderboardStore"

const CACHE_TTL_MS = 15_000

export async function GET() {
  try {
    const cached = getBattleActiveCache()
    if (cached && Date.now() < cached.expiresAt) {
      const leaderboard = await getLeaderboardTop(20)
      return NextResponse.json({ battles: cached.data, leaderboard })
    }

    const battles = await listActiveBattles()
    setBattleActiveCache(battles, CACHE_TTL_MS)
    const leaderboard = await getLeaderboardTop(20)
    return NextResponse.json({ battles, leaderboard })
  } catch (e) {
    logApiError(e, { route: "/api/battles GET" })
    return NextResponse.json({ error: "Failed to load battles" }, { status: 500 })
  }
}

export async function POST() {
  try {
    await rebuildActiveBattleCache()
    return NextResponse.json({ ok: true })
  } catch (e) {
    logApiError(e, { route: "/api/battles POST" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
