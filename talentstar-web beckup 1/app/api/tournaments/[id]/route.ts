import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { getTournament } from "@/lib/tournamentStore"
import { getTeamById } from "@/lib/teamStore"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const tournament = await getTournament(id)
    if (!tournament) return NextResponse.json({ error: "Not found" }, { status: 404 })

    const teamMeta: Record<string, { name: string; slug: string; avatarUrl: string }> = {}
    for (const tid of tournament.teamIds) {
      const t = await getTeamById(tid)
      if (t) {
        teamMeta[tid] = { name: t.name, slug: t.slug, avatarUrl: t.avatarUrl }
      }
    }

    return NextResponse.json({ tournament, teamMeta })
  } catch (e) {
    logApiError(e, { route: "/api/tournaments/[id] GET" })
    return NextResponse.json({ error: "Failed to load tournament" }, { status: 500 })
  }
}
