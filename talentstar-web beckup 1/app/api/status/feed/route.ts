import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getActiveStatuses } from "@/lib/statusStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const viewerUserId = auth.userId

    const statuses = await getActiveStatuses({ viewerUserId })
    return NextResponse.json({ statuses })
  } catch (e) {
    logApiError(e, { route: "/api/status/feed" })
    return apiError("Status feed failed", 500)
  }
}

