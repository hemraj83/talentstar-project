import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getNotifications, getUnreadCount } from "@/lib/notificationStore"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const { searchParams } = new URL(request.url)
    const limitRaw = parseInt(searchParams.get("limit") ?? "30", 10)
    const offsetRaw = parseInt(searchParams.get("offset") ?? "0", 10)
    const limit = Math.min(50, Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 30))
    const offset = Math.max(0, Number.isFinite(offsetRaw) ? offsetRaw : 0)

    const [notifications, unreadCount] = await Promise.all([
      getNotifications(userId, { limit, offset }),
      getUnreadCount(userId),
    ])

    return NextResponse.json({ notifications, unreadCount })
  } catch (e) {
    logApiError(e, { route: "/api/notifications" })
    return apiError("Fetch notifications failed", 500)
  }
}
