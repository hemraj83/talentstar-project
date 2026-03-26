import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { listPayoutsForUser } from "@/lib/payoutStore"
import { PAYOUT_MIN_AMOUNT } from "@/lib/payoutConstants"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const payouts = await listPayoutsForUser(userId)
    return NextResponse.json({ payouts, minAmount: PAYOUT_MIN_AMOUNT })
  } catch (e) {
    logApiError(e, { route: "/api/payout" })
    return apiError("Failed to load payouts", 500)
  }
}
