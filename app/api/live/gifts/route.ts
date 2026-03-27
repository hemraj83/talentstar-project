import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { syncGiftHelpFromCatalog } from "@/lib/helpEngine"
import { getGifts } from "@/lib/liveGiftStore"

export async function GET() {
  try {
    const gifts = await getGifts()
    await syncGiftHelpFromCatalog()
    return NextResponse.json({ gifts })
  } catch (e) {
    logApiError(e, { route: "/api/live/gifts" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
