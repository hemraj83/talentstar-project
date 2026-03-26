import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { getAllHelpForLocale } from "@/lib/helpEngine"
import { normalizeLocale } from "@/lib/i18n"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const locale = normalizeLocale(searchParams.get("locale") ?? "en")
    const data = await getAllHelpForLocale(locale)
    return NextResponse.json(data)
  } catch (e) {
    logApiError(e, { route: "/api/help" })
    return NextResponse.json({ error: "Failed to load help" }, { status: 500 })
  }
}
