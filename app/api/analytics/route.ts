import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { buildAnalyticsDashboard } from "@/lib/analyticsDashboard"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const daysRaw = searchParams.get("days")
    const days = daysRaw ? Number(daysRaw) : 14
    if (!Number.isFinite(days) || days < 1) return apiError("Invalid days", 400)

    const data = await buildAnalyticsDashboard(days)
    return NextResponse.json(data)
  } catch (e) {
    logApiError(e, { route: "/api/analytics" })
    return apiError("Analytics failed", 500)
  }
}

