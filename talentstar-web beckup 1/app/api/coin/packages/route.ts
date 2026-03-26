import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { PURCHASE_PACKAGES } from "@/lib/coinPackages"
import { getUserProfile } from "@/lib/userProfileStore"
import {
  convertUSDToCurrency,
  formatCurrency,
  getCoinValueInr,
  roundFiatAmount,
  sanitizeFiatCurrency,
} from "@/lib/currency"
import { BASE_CURRENCY } from "@/lib/currencyConfig"

export async function GET(request: Request) {
  try {
    let session: { userId: string } | null = null
    try {
      session = await getAuthenticatedUser(request)
    } catch (e) {
      console.error("Auth error:", e)
    }
    const profile = session?.userId ? await getUserProfile(session.userId) : null
    const currency = sanitizeFiatCurrency(profile?.userCurrency ?? "INR")

    const coinValueInr = currency === "INR" ? await getCoinValueInr() : null

    const packages = await Promise.all(
      PURCHASE_PACKAGES.map(async (pkg) => {
        let localized: number
        if (currency === "INR") {
          const shelf = pkg.priceInr ?? pkg.coins * (coinValueInr ?? 0.01)
          localized = roundFiatAmount(shelf, "INR")
        } else {
          localized = await convertUSDToCurrency(pkg.priceUsd, currency)
        }
        return {
          id: pkg.id,
          coins: pkg.coins,
          priceUsd: pkg.priceUsd,
          baseCurrency: BASE_CURRENCY,
          displayCurrency: currency,
          localizedAmount: localized,
          formattedPrice: formatCurrency(localized, currency),
        }
      }),
    )

    return NextResponse.json({ currency, packages })
  } catch (e) {
    console.error("[CRITICAL ERROR]", e)
    logApiError(e, { route: "/api/coin/packages" })
    return apiError("Failed to load packages", 500)
  }
}
