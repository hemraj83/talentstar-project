// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getParentGuardianDashboard } from "@/lib/guardianControlStore"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const parentId = String(searchParams.get("parentId") ?? "").trim().slice(0, 128)
    if (!parentId) return apiError("parentId is required", 400)
    const dashboard = await getParentGuardianDashboard(parentId)
    return NextResponse.json(dashboard)
  } catch (e) {
    logApiError(e, { route: "/api/guardian/dashboard" })
    return apiError("Guardian dashboard failed", 500)
  }
}
