import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { incrementClicks } from "@/lib/ads"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { adIdBodySchema } from "@/lib/schemas/adsEvents"

export async function POST(request: Request) {
  try {
    const parsed = await parseJsonBody(request, adIdBodySchema)
    if (!parsed.ok) return parsed.response

    const ok = await incrementClicks(parsed.data.adId)
    return NextResponse.json({ success: ok })
  } catch (e) {
    logApiError(e, { route: "/api/ads/click" })
    return apiError("Click failed", 500)
  }
}
