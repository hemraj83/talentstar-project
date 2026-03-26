import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { incrementImpressions } from "@/lib/ads"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { adId?: string }
    const adId = String(body.adId ?? "").trim()
    if (!adId) return apiError("adId is required", 400)

    const ok = await incrementImpressions(adId)
    return NextResponse.json({ success: ok })
  } catch (e) {
    logApiError(e, { route: "/api/ads/impression" })
    return apiError("Impression failed", 500)
  }
}
