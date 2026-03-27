import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAdmin } from "@/lib/adminAuth"
import { listPayouts, type PayoutStatus } from "@/lib/payoutStore"

export async function GET(request: Request) {
  const denied = requireAdmin(request)
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") as PayoutStatus | null
    const valid: PayoutStatus[] = ["pending", "approved", "paid"]
    const filter =
      status && valid.includes(status) ? { status } : undefined

    const payouts = await listPayouts(filter)
    return NextResponse.json({ payouts })
  } catch (e) {
    logApiError(e, { route: "/api/admin/payout" })
    return apiError("Failed to load payouts", 500)
  }
}
