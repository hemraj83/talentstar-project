import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireLiveId } from "@/lib/validate"
import { patchSportsMatch, type SportsPatchAction } from "@/lib/liveStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const liveId = requireLiveId(id)
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })

    const body = (await request.json().catch(() => ({}))) as {
      action?: string
      homeTeamName?: string
      awayTeamName?: string
      homeScore?: number
      awayScore?: number
      delta?: number
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const actionType = String(body.action ?? "").trim()
    let action: SportsPatchAction | null = null

    switch (actionType) {
      case "setTeams":
        action = {
          type: "setTeams",
          homeTeamName: String(body.homeTeamName ?? ""),
          awayTeamName: String(body.awayTeamName ?? ""),
        }
        break
      case "setScores":
        action = {
          type: "setScores",
          homeScore: Number(body.homeScore),
          awayScore: Number(body.awayScore),
        }
        break
      case "incHome":
        action = { type: "incHome", delta: body.delta !== undefined ? Number(body.delta) : 1 }
        break
      case "incAway":
        action = { type: "incAway", delta: body.delta !== undefined ? Number(body.delta) : 1 }
        break
      case "timerStart":
        action = { type: "timerStart" }
        break
      case "timerPause":
        action = { type: "timerPause" }
        break
      case "timerReset":
        action = { type: "timerReset" }
        break
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    const result = await patchSportsMatch(liveId, userId, action)
    if (!result.ok) {
      const status =
        result.error.includes("not found") ? 404 : result.error.includes("Not authorized") ? 403 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({ success: true, session: result.session })
  } catch (e) {
    logApiError(e, { route: "/api/live/[id]/sports PATCH" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
