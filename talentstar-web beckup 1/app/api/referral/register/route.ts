import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { registerReferral } from "@/lib/referralStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as { referredBy?: string }
    const referredBy = String(body.referredBy ?? "").trim().slice(0, 128)
    if (!referredBy) return apiError("referredBy is required", 400)
    if (userId === referredBy) return apiError("Self-referral not allowed", 400)

    const ok = await registerReferral(userId, referredBy)
    if (!ok) return apiError("Referral already exists or invalid", 400)

    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/referral/register" })
    return apiError("Referral registration failed", 500)
  }
}
