import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAdmin } from "@/lib/adminAuth"
import { getHelpContentFile, publishHelpContentFile, type HelpContentFile } from "@/lib/helpEngine"

export async function GET(request: Request) {
  const auth = requireAdmin(request)
  if (auth) return auth
  try {
    const file = await getHelpContentFile()
    return NextResponse.json(file)
  } catch (e) {
    logApiError(e, { route: "GET /api/admin/help" })
    return apiError("Failed to load help", 500)
  }
}

export async function PUT(request: Request) {
  const auth = requireAdmin(request)
  if (auth) return auth
  try {
    const body = (await request.json()) as HelpContentFile
    const file = await publishHelpContentFile(body)
    return NextResponse.json({ ok: true, helpVersion: file.helpVersion })
  } catch (e) {
    if (e instanceof Error && e.message === "Invalid help content shape") {
      return apiError("Invalid help content", 400)
    }
    logApiError(e, { route: "PUT /api/admin/help" })
    return apiError("Publish failed", 500)
  }
}
