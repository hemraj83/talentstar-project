import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAdmin } from "@/lib/adminAuth"
import { markPayoutPaid } from "@/lib/payoutStore"

export async function POST(request: Request) {
  const denied = requireAdmin(request)
  if (denied) return denied

  try {
    const body = (await request.json()) as { payoutId?: string }
    const payoutId = String(body.payoutId ?? "").trim()
    if (!payoutId) return apiError("payoutId is required")

    const updated = await markPayoutPaid(payoutId)
    if (!updated) {
      return apiError("Payout not found or not approved", 404)
    }

    return NextResponse.json({ success: true, payout: updated })
  } catch (e) {
    logApiError(e, { route: "/api/admin/payout/paid" })
    return apiError("Mark paid failed", 500)
  }
}
