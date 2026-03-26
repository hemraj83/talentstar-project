import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAdmin } from "@/lib/adminAuth"
import type { ExchangeRatesTable } from "@/lib/currency"
import { saveCoinValueInr, saveCoinValueUsd, saveExchangeRatesTable } from "@/lib/currency"

type Body = {
  coinValueUsd?: number
  coinValueInr?: number
  rates?: ExchangeRatesTable
}

export async function POST(request: Request) {
  const denied = requireAdmin(request)
  if (denied) return denied

  try {
    const body = (await request.json()) as Body

    if (body.coinValueUsd !== undefined) {
      await saveCoinValueUsd(body.coinValueUsd)
    }

    if (body.coinValueInr !== undefined) {
      await saveCoinValueInr(body.coinValueInr)
    }

    if (body.rates && typeof body.rates === "object") {
      await saveExchangeRatesTable(body.rates)
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    if (
      e instanceof Error &&
      (e.message === "INVALID_COIN_VALUE" || e.message === "INVALID_COIN_VALUE_INR")
    ) {
      return apiError("Invalid coin value", 400)
    }
    logApiError(e, { route: "/api/admin/currency" })
    return apiError("Update failed", 500)
  }
}
