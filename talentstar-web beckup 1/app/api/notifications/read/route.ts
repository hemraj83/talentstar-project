import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { markAsRead, markAllAsRead } from "@/lib/notificationStore"
import { z } from "zod"

const bodySchema = z.object({
  notificationId: z.string().min(1).max(128).optional(),
  markAll: z.boolean().optional(),
})

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return apiError("Invalid JSON", 400)
    }

    const parsed = bodySchema.safeParse(raw)
    if (!parsed.success) return apiError("Invalid body", 400)

    const { notificationId, markAll } = parsed.data

    if (markAll) {
      const count = await markAllAsRead(userId)
      return NextResponse.json({ marked: count })
    }

    if (!notificationId) return apiError("notificationId is required when not markAll")

    const ok = await markAsRead(notificationId)
    return NextResponse.json({ marked: ok ? 1 : 0 })
  } catch (e) {
    logApiError(e, { route: "/api/notifications/read" })
    return apiError("Mark read failed", 500)
  }
}
