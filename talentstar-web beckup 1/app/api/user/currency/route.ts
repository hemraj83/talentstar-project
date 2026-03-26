import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { setUserCurrencyPreferences } from "@/lib/userProfileStore"
import { sanitizeCountryCode, sanitizeFiatCurrency } from "@/lib/currency"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as {
      userCurrency?: string
      countryCode?: string
    }

    const userCurrency = sanitizeFiatCurrency(body.userCurrency ?? "USD")
    const countryCode = sanitizeCountryCode(body.countryCode ?? "US")

    const profile = await setUserCurrencyPreferences(userId, {
      userCurrency,
      countryCode,
    })

    return NextResponse.json({
      success: true,
      userCurrency: profile.userCurrency,
      countryCode: profile.countryCode,
    })
  } catch (e) {
    logApiError(e, { route: "/api/user/currency" })
    return apiError("Update failed", 500)
  }
}
