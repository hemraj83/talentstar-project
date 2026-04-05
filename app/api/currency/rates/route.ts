// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import {
  getCoinValueUsd,
  loadExchangeRatesTable,
} from "@/lib/currency"
import { BASE_CURRENCY } from "@/lib/currencyConfig"

/**
 * Public exchange snapshot + coin value (for display; rates are not secret).
 */
export async function GET() {
  try {
    const [rates, coinValueUsd] = await Promise.all([
      loadExchangeRatesTable(),
      getCoinValueUsd(),
    ])

    return NextResponse.json({
      baseCurrency: BASE_CURRENCY,
      rates,
      coinValueUsd,
    })
  } catch (e) {
    logApiError(e, { route: "/api/currency/rates" })
    return NextResponse.json(
      {
        baseCurrency: BASE_CURRENCY,
        rates: { USD: 1 },
        coinValueUsd: 0.001,
        error: "fallback",
      },
      { status: 200 },
    )
  }
}
