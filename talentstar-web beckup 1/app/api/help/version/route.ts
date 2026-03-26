import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { getHelpVersion } from "@/lib/helpEngine"

export async function GET() {
  try {
    const helpVersion = await getHelpVersion()
    return NextResponse.json({ helpVersion })
  } catch (e) {
    logApiError(e, { route: "/api/help/version" })
    return NextResponse.json({ error: "Failed to read version" }, { status: 500 })
  }
}
