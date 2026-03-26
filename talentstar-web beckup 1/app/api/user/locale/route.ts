import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getUserProfile, setUserLocale } from "@/lib/userProfileStore"
import { LOCALES, normalizeLocale, type Locale } from "@/lib/i18n"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const profile = await getUserProfile(userId)
    return NextResponse.json({
      locale: profile.locale ?? null,
    })
  } catch (e) {
    logApiError(e, { route: "GET /api/user/locale" })
    return apiError("Failed to load locale", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as { locale?: string }
    const raw = String(body.locale ?? "").trim()
    const loc = normalizeLocale(raw)
    if (!LOCALES.includes(loc as Locale)) return apiError("Invalid locale", 400)
    const profile = await setUserLocale(userId, loc)
    return NextResponse.json({
      success: true,
      locale: profile.locale,
    })
  } catch (e) {
    logApiError(e, { route: "POST /api/user/locale" })
    return apiError("Update failed", 500)
  }
}
