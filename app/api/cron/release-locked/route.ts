// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { releaseLockedFunds } from "@/lib/db"
import { logApiError } from "@/lib/api"
import { invalidateWalletCache } from "@/lib/walletCache"

/**
 * Scheduled or manual run: release all eligible creator locked → earning (7-day hold).
 * Secure with CRON_SECRET: Authorization: Bearer <CRON_SECRET>
 */
export async function POST(request: Request) {
  try {
    const secret = process.env.CRON_SECRET
    const auth = request.headers.get("authorization")
    const ok =
      secret &&
      auth === `Bearer ${secret}`
    if (!ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await releaseLockedFunds()
    for (const id of result.usersAffected) {
      invalidateWalletCache(id)
    }

    return NextResponse.json(result)
  } catch (e) {
    logApiError(e, { route: "/api/cron/release-locked" })
    return NextResponse.json({ error: "Release failed" }, { status: 500 })
  }
}
