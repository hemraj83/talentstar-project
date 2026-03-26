import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators } from "@/data/videos"
import { hasRequestedDM, setRequestedDM } from "@/lib/dmStore"
import { consumeDMRequestRate } from "@/lib/dmRateLimiter"
import { createGuardianAlert, logGuardianActivity } from "@/lib/guardianControlStore"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { fromUserId?: string; toUserId?: string }

    const fromUserId = String(body.fromUserId ?? "").trim().slice(0, 128)
    const toUserId = String(body.toUserId ?? "").trim().slice(0, 128)

    if (!fromUserId) return apiError("fromUserId is required")
    if (!toUserId) return apiError("toUserId is required")
    if (fromUserId === toUserId) return apiError("Cannot message yourself", 400)

    const creator = creators.find((c) => c.id === toUserId)
    if (!creator) return apiError("Creator not found", 404)
    if (creator.id === "upload") return apiError("Cannot message upload account", 400)

    const rate = await consumeDMRequestRate(fromUserId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const alreadyRequested = await hasRequestedDM(fromUserId, toUserId)
    if (alreadyRequested) {
      return NextResponse.json({ success: true, alreadyRequested: true })
    }

    await setRequestedDM(fromUserId, toUserId)
    logGuardianActivity({
      userId: fromUserId,
      type: "dm_request_sent",
      severity: "low",
      detail: `to:${toUserId}`,
    }).catch(() => {})
    createGuardianAlert({
      childId: toUserId,
      type: "suspicious_activity",
      severity: "medium",
      message: `New DM request from ${fromUserId}.`,
    }).catch(() => {})
    return NextResponse.json({ success: true, requested: true })
  } catch (e) {
    logApiError(e, { route: "/api/dm/request" })
    return apiError("DM request failed", 500)
  }
}
