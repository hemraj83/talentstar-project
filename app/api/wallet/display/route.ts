// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getBalance } from "@/lib/wallet"
import { getUserProfile } from "@/lib/userProfileStore"
import {
  convertCoinsToCurrency,
  formatCoinsAsCurrency,
  sanitizeFiatCurrency,
} from "@/lib/currency"
import { getTaxRate } from "@/lib/countryRules"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const [coins, profile] = await Promise.all([
      getBalance(userId),
      getUserProfile(userId),
    ])

    const currency = sanitizeFiatCurrency(profile.userCurrency ?? "USD")
    const countryCode = profile.countryCode ?? "US"

    let convertedValue = await convertCoinsToCurrency(coins, currency)
    if (!Number.isFinite(convertedValue)) {
      convertedValue = await convertCoinsToCurrency(coins, "USD")
    }

    let formatted: string
    try {
      formatted = await formatCoinsAsCurrency(coins, currency)
    } catch {
      formatted = await formatCoinsAsCurrency(coins, "USD")
    }

    return NextResponse.json({
      coins,
      currency,
      countryCode,
      convertedValue,
      formatted,
      taxRate: getTaxRate(countryCode),
    })
  } catch (e) {
    logApiError(e, { route: "/api/wallet/display" })
    return apiError("Wallet display failed", 500)
  }
}
