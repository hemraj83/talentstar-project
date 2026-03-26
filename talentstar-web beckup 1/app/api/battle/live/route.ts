import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { buildBattleLivePayload } from "@/lib/battleLivePayload"

/**
 * Polling fallback for battle live state (same shape as GET /api/battles/[id]).
 * Query: ?battleId=
 */
export async function GET(request: Request) {
  try {
    const battleId = new URL(request.url).searchParams.get("battleId")?.trim()
    if (!battleId) {
      return NextResponse.json({ error: "battleId is required" }, { status: 400 })
    }
    const payload = await buildBattleLivePayload(battleId)
    if (!payload) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/battle/live GET" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
