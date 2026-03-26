import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { advanceMatchWinner } from "@/lib/tournamentStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { id } = await params
    const body = (await request.json().catch(() => ({}))) as {
      matchId?: string
      winnerTeamId?: string
    }
    const matchId = String(body.matchId ?? "").trim()
    const winnerTeamId = String(body.winnerTeamId ?? "").trim()

    if (!matchId) return NextResponse.json({ error: "matchId is required" }, { status: 400 })
    if (!winnerTeamId) return NextResponse.json({ error: "winnerTeamId is required" }, { status: 400 })

    const result = await advanceMatchWinner(id, matchId, winnerTeamId, userId)
    if (!result.ok) {
      const status =
        result.error.includes("not found") ? 404 : result.error.includes("organizer") ? 403 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({ success: true, tournament: result.tournament })
  } catch (e) {
    logApiError(e, { route: "/api/tournaments/[id]/advance" })
    return NextResponse.json({ error: "Failed to advance match" }, { status: 500 })
  }
}
