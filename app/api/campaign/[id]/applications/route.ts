import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getApplicationsByCampaign } from "@/lib/campaignStore"
import { creators } from "@/data/videos"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: campaignId } = await params
    const applications = await getApplicationsByCampaign(campaignId)
    const enriched = applications.map((a) => {
      const creator = creators.find((c) => c.id === a.creatorId)
      return {
        ...a,
        creatorHandle: creator?.handle,
        creatorDisplayName: creator?.displayName,
        creatorFollowers: creator?.followers,
      }
    })
    return NextResponse.json({ applications: enriched })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/[id]/applications" })
    return apiError("Applications fetch failed", 500)
  }
}
