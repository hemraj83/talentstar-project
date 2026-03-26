import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { createTeam, listTeams } from "@/lib/teamStore"
import { getTeamFollowerCount } from "@/lib/teamFollowStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET() {
  try {
    const teams = await listTeams()
    const rows = await Promise.all(
      teams.map(async (team) => ({
        team,
        followers: await getTeamFollowerCount(team.id),
      })),
    )
    return NextResponse.json({ teams, rows })
  } catch (e) {
    logApiError(e, { route: "/api/teams GET" })
    return apiError("Failed to list teams", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as {
      name?: string
      bio?: string
      slug?: string
      avatarUrl?: string
    }

    const team = await createTeam({
      name: body.name ?? "",
      bio: body.bio ?? "",
      slug: body.slug,
      createdByUserId: userId,
      avatarUrl: body.avatarUrl,
    })
    return NextResponse.json({ team })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Create failed"
    if (msg.includes("required")) return apiError(msg, 400)
    logApiError(e, { route: "/api/teams POST" })
    return apiError(msg, 400)
  }
}
