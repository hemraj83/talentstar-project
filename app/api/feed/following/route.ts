import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getFollowing } from "@/lib/followStore"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { videos } from "@/data/videos"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const followingIds = await getFollowing(userId)
    if (followingIds.length === 0) {
      return NextResponse.json({ videos: [] })
    }

    const followingSet = new Set(followingIds)
    const uploads = await getUploads()
    const uploadedTalent = uploads.map(uploadedToTalentVideo)
    const seedFromFollowing = videos.filter((v) => followingSet.has(v.creatorId))
    const uploadedFromFollowing = uploadedTalent.filter((v) => followingSet.has(v.creatorId))

    const all = await applyEngagementToVideos([...uploadedFromFollowing, ...seedFromFollowing])
    const sorted = all.sort((a, b) => b.createdAtISO.localeCompare(a.createdAtISO))

    return NextResponse.json({ videos: sorted })
  } catch (e) {
    logApiError(e, { route: "/api/feed/following" })
    return apiError("Following feed failed", 500)
  }
}
