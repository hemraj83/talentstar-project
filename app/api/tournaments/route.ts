import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { createTournament, listTournaments } from "@/lib/tournamentStore"
import { getTeamById } from "@/lib/teamStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET() {
  try {
    const tournaments = await listTournaments()
    return NextResponse.json({ tournaments })
  } catch (e) {
    logApiError(e, { route: "/api/tournaments GET" })
    return NextResponse.json({ error: "Failed to list tournaments" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json().catch(() => ({}))) as {
      name?: string
      description?: string
      teamIds?: string[]
    }
    const name = String(body.name ?? "").trim()
    const description = String(body.description ?? "").trim()
    const teamIds = Array.isArray(body.teamIds) ? body.teamIds.map((x) => String(x).trim()) : []

    if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 })
    if (teamIds.length < 2) return NextResponse.json({ error: "At least 2 teams are required" }, { status: 400 })

    const unique = [...new Set(teamIds)]
    for (const tid of unique) {
      const t = await getTeamById(tid)
      if (!t) return NextResponse.json({ error: `Unknown team: ${tid}` }, { status: 400 })
    }

    const tournament = await createTournament({
      name,
      description,
      teamIds: unique,
      createdByUserId: userId,
    })

    return NextResponse.json({ success: true, tournament })
  } catch (e) {
    if (e instanceof Error && e.message.includes("Need at least")) {
      return NextResponse.json({ error: e.message }, { status: 400 })
    }
    logApiError(e, { route: "/api/tournaments POST" })
    return NextResponse.json({ error: "Failed to create tournament" }, { status: 500 })
  }
}
