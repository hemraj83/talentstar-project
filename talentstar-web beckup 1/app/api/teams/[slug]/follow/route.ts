import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getTeamBySlug } from "@/lib/teamStore"
import {
  followTeam,
  getTeamFollowState,
  getTeamFollowerCount,
  unfollowTeam,
} from "@/lib/teamFollowStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { slug } = await context.params
    const team = await getTeamBySlug(decodeURIComponent(slug))
    if (!team) return apiError("Team not found", 404)

    const count = await getTeamFollowerCount(team.id)
    const following = await getTeamFollowState(team.id, userId)
    return NextResponse.json({ following, followerCount: count })
  } catch (e) {
    logApiError(e, { route: "/api/teams/[slug]/follow GET" })
    return apiError("Follow status failed", 500)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { slug } = await context.params
    const team = await getTeamBySlug(decodeURIComponent(slug))
    if (!team) return apiError("Team not found", 404)

    const body = (await request.json()) as {
      action?: "follow" | "unfollow"
    }
    const action = body.action
    if (action !== "follow" && action !== "unfollow") {
      return apiError("action must be follow or unfollow", 400)
    }

    if (action === "follow") {
      const res = await followTeam(team.id, userId)
      return NextResponse.json({ following: res.following, followerCount: res.count })
    }
    const res = await unfollowTeam(team.id, userId)
    return NextResponse.json({ following: res.following, followerCount: res.count })
  } catch (e) {
    logApiError(e, { route: "/api/teams/[slug]/follow POST" })
    return apiError("Follow action failed", 500)
  }
}
