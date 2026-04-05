import { NextResponse } from "next/server"
import { adminSecretMatchesRequest, getAdminSecretFromEnv } from "@/lib/admin/adminSecret"

/**
 * Validates admin using `ADMIN_SECRET` (or legacy `ADMIN_TOKEN` if secret unset).
 * Use `Authorization: Bearer <secret>` or `X-Admin-Token: <secret>`.
 */
export function requireAdmin(request: Request): NextResponse | null {
  const secret = getAdminSecretFromEnv()
  if (!secret) {
    return NextResponse.json(
      { success: false, error: "Admin is not configured (ADMIN_SECRET)" },
      { status: 503 },
    )
  }
  if (!adminSecretMatchesRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
  }
  return null
}
