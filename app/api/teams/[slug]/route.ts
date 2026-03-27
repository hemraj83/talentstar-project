import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getTeamBySlug, updateTeamMeta } from "@/lib/teamStore"
import { getTeamFollowerCount } from "@/lib/teamFollowStore"
import { computeTeamStats } from "@/lib/teamStats"
import { getTeamPerformance } from "@/lib/teamPerformanceStore"
import { videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params
    const team = await getTeamBySlug(decodeURIComponent(slug))
    if (!team) return apiError("Team not found", 404)

    const uploads = await getUploads()
    const merged = await applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])
    const followerCount = await getTeamFollowerCount(team.id)
    const stats = computeTeamStats(team, merged, followerCount)
    const performance = await getTeamPerformance(team.id)

    return NextResponse.json({ team, stats, performance })
  } catch (e) {
    logApiError(e, { route: "/api/teams/[slug] GET" })
    return apiError("Failed to load team", 500)
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { slug } = await context.params
    const body = (await request.json()) as {
      name?: string
      bio?: string
      avatarUrl?: string
    }

    const team = await updateTeamMeta(decodeURIComponent(slug), userId, {
      name: body.name,
      bio: body.bio,
      avatarUrl: body.avatarUrl,
    })
    return NextResponse.json({ team })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Update failed"
    if (msg.includes("not found")) return apiError(msg, 404)
    if (msg.includes("Only")) return apiError(msg, 403)
    logApiError(e, { route: "/api/teams/[slug] PATCH" })
    return apiError(msg, 400)
  }
}
