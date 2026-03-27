import { NextResponse } from "next/server"

/**
 * Bearer ADMIN_SECRET for admin-only routes (payout approval, etc.).
 */
export function requireAdmin(request: Request): NextResponse | null {
  const secret = process.env.ADMIN_SECRET
  if (!secret) {
    return NextResponse.json(
      { error: "Admin is not configured (ADMIN_SECRET)" },
      { status: 503 },
    )
  }
  const auth = request.headers.get("authorization")
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return null
}
