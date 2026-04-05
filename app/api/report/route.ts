// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAdmin } from "@/lib/adminAuth"
import {
  buildUserFinancialReport,
  CSV_HEADER,
  reportToCsvRow,
} from "@/lib/userFinancialReport"
import { getFinancialLedger } from "@/lib/financialLedger"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

/**
 * GET /api/report?userId=
 * Optional: &format=csv — single-user export
 * Optional: &scope=global — country + platform aggregates (ADMIN_SECRET required)
 */
export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const format = String(searchParams.get("format") ?? "").toLowerCase()
    const scope = String(searchParams.get("scope") ?? "").toLowerCase()

    const report = await buildUserFinancialReport(userId)

    if (format === "csv") {
      const body = `${CSV_HEADER}\n${reportToCsvRow(report)}\n`
      return new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="talentstar-report-${userId.slice(0, 16)}.csv"`,
        },
      })
    }

    const payload: Record<string, unknown> = {
      ...report,
    }

    if (scope === "global") {
      const denied = requireAdmin(request)
      if (denied) return denied
      const ledger = await getFinancialLedger()
      payload.countryLedger = ledger.byCountry
      payload.platformCoins = ledger.platformCoins
    }

    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/report" })
    return apiError("Report failed", 500)
  }
}
