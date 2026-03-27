import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { viewStatusOnce } from "@/lib/statusStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const viewerUserId = auth.userId
    const body = (await request.json()) as {
      statusId?: string
    }

    const statusId = body.statusId
    if (!statusId) return apiError("statusId is required")

    const res = await viewStatusOnce({ statusId, viewerUserId })
    return NextResponse.json({ viewed: res.viewed, viewsCount: res.viewsCount })
  } catch (e) {
    logApiError(e, { route: "/api/status/view" })
    return apiError("Status view failed", 500)
  }
}

